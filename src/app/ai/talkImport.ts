import { AiError, modelToSend } from "@core/ai";
import { buildDraftPrompt, EMPTY_DRAFT, parseDraft, type TalkDraft } from "@core/talkImport";
import { streamGemini } from "./gemini";
import { hasKey } from "./keys";
import { streamClaude } from "./lazy";
import { SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import { getAiSettings } from "./settings";

/** 지금 AI 설정의 모델 이름 (예상 비용을 셀 때) */
export function analyzeModel(): string {
  return modelToSend(getAiSettings());
}

/**
 * 가져온 대화를 묶음마다 차례로 AI에게 읽혀 초안을 만든다 (답장과 같은 AI 설정·키).
 * 묶음 하나를 읽을 때마다 onPart(읽은 묶음 수)를 부른다. signal로 멈출 수 있다.
 * 어떤 묶음의 답을 읽지 못하면 그 묶음은 건너뛰고 지난 초안을 이어 쓴다.
 */
export async function analyzeTalk(opts: {
  parts: readonly string[];
  character: string;
  me: string;
  signal: AbortSignal;
  onPart: (done: number) => void;
}): Promise<TalkDraft> {
  const s = getAiSettings();
  const key = SERVER_MODE ? SERVER_KEY_PLACEHOLDER : s.keys[s.provider].trim();
  const model = modelToSend(s);
  if (!model || !(await hasKey(s.provider))) throw new AiError("nokey");
  const stream = s.provider === "claude" ? streamClaude : streamGemini;

  let draft: TalkDraft = EMPTY_DRAFT;
  let read = 0;
  for (const [index, part] of opts.parts.entries()) {
    const text = await stream({
      key,
      model,
      depth: s.depth,
      prompt: buildDraftPrompt({
        character: opts.character,
        me: opts.me,
        part,
        index,
        total: opts.parts.length,
        draft,
      }),
      signal: opts.signal,
      onText: () => {},
    });
    const next = parseDraft(text);
    if (next) {
      draft = next;
      read++;
    }
    opts.onPart(index + 1);
  }
  if (read === 0) throw new AiError("other");
  return draft;
}
