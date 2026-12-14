import { photoBlob, shrinkTo } from "@app/photos";
import { AiError, type ChatImage, type ChatPrompt, modelToSend } from "@core/ai";
import type { ReplySource } from "@core/chat";
import { AI_MAX_SIDE, parsePhotoRef } from "@core/photos";
import { buildInitiativePrompt, buildPrompt } from "@core/prompts";
import type { RoomId, Timestamp } from "@core/types";
import { streamGemini } from "./gemini";
import { hasKey } from "./keys";
import { streamClaude } from "./lazy";
import { SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import { refreshRecap } from "./recap";
import { getAiSettings } from "./settings";
import { assertBudget, usageReporter } from "./usage";

/** 답장 받는 곳이 저장통에 부탁하는 일 */
export interface ReplyHooks {
  /** 지난 대화 요약 저장 (actions.saveRecap) */
  saveRecap?: (roomId: RoomId, text: string, upToAt: Timestamp) => void;
}

/**
 * 캐릭터 답장을 AI에서 받는 곳 (AccountProvider가 기본으로 쓴다).
 * 그때그때 이 기기의 AI 설정을 읽어서, 고른 회사에 보낸다 (② 내 서버면 서버를 거친다).
 * 실제 사용량은 usageReporter로 남기고, 대화가 길어지면 뒤에서 지난 대화 요약을 만든다.
 */
export function createAiReplySource(hooks: ReplyHooks = {}): ReplySource {
  return {
    async reply({ data, pairId, roomId, now, signal, onText, cue }) {
      const s = getAiSettings();
      const key = SERVER_MODE ? SERVER_KEY_PLACEHOLDER : s.keys[s.provider].trim();
      const model = modelToSend(s);
      if (!model || !(await hasKey(s.provider))) throw new AiError("nokey");
      assertBudget(data);
      // 멈추기 신호를 브라우저의 진짜 AbortSignal로 이어 준다 (요청을 끊는 데 필요)
      const ctrl = new AbortController();
      if (signal.aborted) ctrl.abort();
      signal.addEventListener("abort", () => ctrl.abort());
      if (hooks.saveRecap) void refreshRecap(data, pairId, roomId, hooks.saveRecap);
      const opts = {
        key,
        model,
        // 먼저 톡은 짧은 한두 마디라 가장 짧게 생각한다 (생각한 양도 답 값으로 낸다)
        depth: cue ? ("off" as const) : s.depth,
        prompt: cue
          ? buildInitiativePrompt(data, pairId, roomId, now, cue)
          : await withImages(buildPrompt(data, pairId, roomId, now)),
        signal: ctrl.signal,
        onText: onText ?? (() => {}),
        onUsage: usageReporter(cue ? "firstTalk" : "reply", pairId, s.provider),
      };
      return s.provider === "claude" ? streamClaude(opts) : streamGemini(opts);
    },
  };
}

/** 한 번에 AI에게 보내는 사진 수 (요금이 늘지 않게) */
const MAX_IMAGES = 4;

/**
 * 사진 보내기 (C-07): 마지막 내 차례에 사진이 있으면 긴 쪽 1024px로 줄여 함께 보낸다.
 * 지난 차례의 사진은 "(사진)"이라는 글만 남긴다 (매번 다시 보내면 요금이 는다).
 * 지운 사진이나 못 읽은 사진은 건너뛴다.
 */
async function withImages(prompt: ChatPrompt): Promise<ChatPrompt> {
  const last = prompt.turns[prompt.turns.length - 1];
  const refs = last?.photoIds?.slice(-MAX_IMAGES) ?? [];
  if (!last || refs.length === 0) return prompt;
  const images: ChatImage[] = [];
  for (const ref of refs) {
    const at = parsePhotoRef(ref);
    const blob = at && (await photoBlob(at.phoneId, at.id).catch(() => null));
    if (!blob) continue;
    try {
      images.push({
        mediaType: "image/jpeg",
        data: await toBase64(await shrinkTo(blob, AI_MAX_SIDE)),
      });
    } catch {
      // 줄이지 못한 사진은 글로만 알린다
    }
  }
  if (!images.length) return prompt;
  return { ...prompt, turns: [...prompt.turns.slice(0, -1), { ...last, images }] };
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
