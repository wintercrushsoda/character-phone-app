import { modelToSend } from "@core/ai";
import { buildRecapPrompt, recapPlan } from "@core/prompts";
import type { AccountData, PairId, RoomId, Timestamp } from "@core/types";
import { streamGemini } from "./gemini";
import { hasKey } from "./keys";
import { streamClaude } from "./lazy";
import { SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import { getAiSettings } from "./settings";
import { usageReporter } from "./usage";

/** 요약은 짧고 쉬운 일이라 Claude는 가장 싼 모델로 한다. Gemini는 고른 모델을 그대로 쓴다 */
export const RECAP_MODEL = "claude-haiku-5-5";

/** 지금 요약을 만들고 있는 대화방 (같은 방을 두 번 부르지 않게) */
const busy = new Set<RoomId>();

/**
 * 지난 대화 요약을 필요할 때만 뒤에서 만든다 (core/prompts의 recapPlan이 정한다).
 * 답장을 기다리게 하지 않고, 실패해도 조용히 넘어간다 (다음 답장 때 다시 해 본다).
 */
export async function refreshRecap(
  data: AccountData,
  pairId: PairId,
  roomId: RoomId,
  save: (roomId: RoomId, text: string, upToAt: Timestamp) => void,
): Promise<void> {
  if (busy.has(roomId)) return;
  const room = data.rooms.find((r) => r.id === roomId);
  const messages = data.messages
    .filter((m) => m.roomId === roomId)
    .sort((a, b) => a.sentAt - b.sentAt);
  const plan = recapPlan(messages, room);
  if (!plan) return;
  const s = getAiSettings();
  const model = s.provider === "claude" ? RECAP_MODEL : modelToSend(s);
  if (!model || !(await hasKey(s.provider))) return;
  busy.add(roomId);
  try {
    const opts = {
      key: SERVER_MODE ? SERVER_KEY_PLACEHOLDER : s.keys[s.provider].trim(),
      model,
      depth: "off" as const,
      prompt: buildRecapPrompt(data, pairId, plan.before, plan.add),
      signal: new AbortController().signal,
      onText: () => {},
      onUsage: usageReporter("recap", pairId, s.provider),
      cacheTurns: false,
    };
    const text = s.provider === "claude" ? await streamClaude(opts) : await streamGemini(opts);
    if (text.trim()) save(roomId, text, plan.upToAt);
  } catch {
    // 다음 답장 때 다시 해 본다
  } finally {
    busy.delete(roomId);
  }
}
