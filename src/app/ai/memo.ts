import { AiError, modelToSend } from "@core/ai";
import { buildMemoPrompt } from "@core/prompts";
import type { AccountData, PairId } from "@core/types";
import { streamGemini } from "./gemini";
import { hasKey } from "./keys";
import { streamClaude } from "./lazy";
import { SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import { getAiSettings } from "./settings";
import { assertBudget, usageReporter } from "./usage";

/**
 * 메모를 캐릭터에게 보여 주고 한마디 받기 (X-03). 답장과 같은 AI 설정을 쓴다.
 * 오류는 답장과 같은 AiError로 던진다 (키 없음, 한도 …).
 */
export async function askMemoNote(
  data: AccountData,
  pairId: PairId,
  memo: { title: string; body: string },
  signal: AbortSignal,
): Promise<string> {
  const s = getAiSettings();
  const key = SERVER_MODE ? SERVER_KEY_PLACEHOLDER : s.keys[s.provider].trim();
  const model = modelToSend(s);
  if (!model || !(await hasKey(s.provider))) throw new AiError("nokey");
  assertBudget(data);
  const opts = {
    key,
    model,
    depth: s.depth,
    prompt: buildMemoPrompt(data, pairId, memo, Date.now()),
    signal,
    onText: () => {},
    onUsage: usageReporter("memo", pairId, s.provider),
  };
  const text = s.provider === "claude" ? await streamClaude(opts) : await streamGemini(opts);
  // 한마디만: 빈 줄로 나뉘어 와도 한 덩어리로 붙인다
  return text.replace(/\s*\n\s*\n\s*/g, " ").trim();
}
