import { AiError, type ChatPrompt, modelToSend } from "@core/ai";
import {
  buildDraftPrompt,
  buildMergePrompt,
  buildNotesPrompt,
  EMPTY_DRAFT,
  NOTE_LIMITS,
  noteKey,
  parseDraft,
  READ_AT_ONCE,
  READER_MODEL,
  readsDirect,
  type TalkDraft,
} from "@core/talkImport";
import type { PairId } from "@core/types";
import { streamGemini } from "./gemini";
import { hasKey } from "./keys";
import { streamClaude } from "./lazy";
import { SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import { getNote, putNote } from "./noteCache";
import { getAiSettings } from "./settings";
import { assertBudgetNow, usageReporter } from "./usage";

/** 지금 AI 설정: 회사 · 고른 모델 · 1차 읽기 모델 (예상 비용을 셀 때) */
export function analyzeModels(): { provider: "claude" | "gemini"; model: string; reader: string } {
  const s = getAiSettings();
  const model = modelToSend(s);
  return { provider: s.provider, model, reader: s.provider === "claude" ? READER_MODEL : model };
}

export type AnalyzeStep = { stage: "read" | "draft"; done: number; total: number };

/**
 * 가져온 대화로 초안을 만든다 (답장과 같은 AI 키).
 * - 묶음이 하나면: 마지막 모델(model)이 원문을 바로 읽는다.
 * - 여럿이면: 1차로 싼 모델이 묶음마다 메모를 남기고(몇 개씩 함께), 2차로 마지막 모델이 메모만 합친다.
 * 메모를 읽지 못한 묶음은 건너뛴다. signal로 멈출 수 있다.
 */
export async function analyzeTalk(opts: {
  parts: readonly string[];
  character: string;
  me: string;
  /** 마지막 초안 모델. 없으면 AI 설정의 모델 */
  model?: string;
  /** 사용량 기록에 붙일 페어 (새 페어면 null) */
  pairId?: PairId | null;
  signal: AbortSignal;
  onStep: (step: AnalyzeStep) => void;
}): Promise<TalkDraft> {
  const s = getAiSettings();
  const key = SERVER_MODE ? SERVER_KEY_PLACEHOLDER : s.keys[s.provider].trim();
  const { model: picked, reader } = analyzeModels();
  const model = opts.model || picked;
  if (!model || !(await hasKey(s.provider))) throw new AiError("nokey");
  const stream = s.provider === "claude" ? streamClaude : streamGemini;
  const onUsage = usageReporter("import", opts.pairId ?? null, s.provider);
  const ask = (m: string, prompt: ChatPrompt, depth = s.depth) => {
    // 한도를 "멈추기"로 정했으면 부를 때마다 본다 (100%가 되면 중간에 멈춘다)
    assertBudgetNow();
    return stream({ key, model: m, depth, prompt, signal: opts.signal, onText: () => {}, onUsage });
  };
  const { parts, character, me } = opts;

  if (readsDirect(model, parts.length, reader)) {
    opts.onStep({ stage: "draft", done: 0, total: 1 });
    const draft = parseDraft(
      await ask(
        model,
        buildDraftPrompt({
          character,
          me,
          part: parts[0] ?? "",
          index: 0,
          total: 1,
          draft: EMPTY_DRAFT,
        }),
        "off",
      ),
    );
    if (!draft) throw new AiError("other");
    return draft;
  }

  // 1차 읽기: 싼 모델, 짧게 생각 (몇 묶음씩 함께 보낸다)
  const notes: (TalkDraft | null)[] = Array.from({ length: parts.length }, () => null);
  // 전에 읽어 둔 묶음은 다시 보내지 않는다 (탭을 닫았다가 이어서 할 때)
  const keys = parts.map((p) => noteKey(reader, character, me, p));
  keys.forEach((k, i) => {
    notes[i] = getNote(k);
  });
  const todo = notes.flatMap((n, i) => (n ? [] : [i]));
  let done = parts.length - todo.length;
  let next = 0;
  opts.onStep({ stage: "read", done, total: parts.length });
  let lastError: unknown = null;
  const worker = async () => {
    while (next < todo.length) {
      const index = todo[next++] ?? 0;
      try {
        const text = await ask(
          reader,
          buildNotesPrompt({ character, me, part: parts[index] ?? "", index, total: parts.length }),
          "off",
        );
        const note = parseDraft(text, NOTE_LIMITS);
        notes[index] = note;
        if (note) putNote(keys[index] ?? "", note);
      } catch (e) {
        // 멈춤·키 문제는 바로 끝낸다. 그 밖의 실패는 그 묶음만 건너뛴다
        if (
          opts.signal.aborted ||
          (e instanceof AiError && (e.kind === "nokey" || e.kind === "key" || e.kind === "budget"))
        )
          throw e;
        lastError = e;
      }
      done++;
      opts.onStep({ stage: "read", done, total: parts.length });
    }
  };
  await Promise.all(Array.from({ length: Math.min(READ_AT_ONCE, todo.length) }, worker));
  const read = notes.filter((n): n is TalkDraft => n !== null);
  if (read.length === 0) throw lastError ?? new AiError("other");

  // 2차 합치기: 고른 모델이 메모만 읽는다
  opts.onStep({ stage: "draft", done: parts.length, total: parts.length });
  // 정리는 메모만 읽으므로 짧게 생각하게 보낸다 (비용 대부분이 생각 글자다)
  const draft = parseDraft(
    await ask(model, buildMergePrompt({ character, me, notes: read }), "off"),
  );
  if (!draft) throw new AiError("other");
  return draft;
}
