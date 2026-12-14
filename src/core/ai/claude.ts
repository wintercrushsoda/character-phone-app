import type { ChatPrompt } from "./prompt";
import type { Depth } from "./provider";

/** 생각 깊이 → Claude의 effort. 지금 모델은 생각을 끌 수 없어서 "끔"은 가장 짧게(low) */
export function claudeEffort(depth: Depth): "low" | "medium" | "high" {
  return depth === "off" ? "low" : depth === "deep" ? "high" : "medium";
}

/**
 * AI가 답을 거절했을 때 Anthropic 서버가 알아서 다른 모델로 다시 답하게 하는 기능(fallbacks)을
 * 쓸 수 있는 모델. 그 밖의 모델(직접 입력 포함)에는 보내지 않는다.
 */
export const CLAUDE_FALLBACK_MODELS: readonly string[] = ["claude-opus-5-5", "claude-sonnet-5-5"];

/** Anthropic API 주소. ② 서버가 먼저 톡을 만들 때 바로 부른다 */
export const ANTHROPIC_BASE = "https://api.anthropic.com";

/**
 * 한 번에 받는(스트리밍 아님) Messages API 본문. ② 서버의 먼저 톡(I-05)에서 쓴다.
 * 먼저 톡은 짧아서 받을 글 길이를 줄여 둔다. 생각 깊이는 정해 둔 모델에만 보낸다.
 */
export function claudeBody(prompt: ChatPrompt, model: string, depth: Depth, known: boolean) {
  const last = prompt.turns.length - 1;
  return {
    model,
    max_tokens: 16000,
    system: prompt.system,
    messages: prompt.turns.map((t, i) =>
      i === last
        ? {
            role: "user",
            content: [
              { type: "text", text: t.text },
              { type: "text", text: prompt.context },
            ],
          }
        : { role: t.role, content: t.text },
    ),
    ...(known ? { output_config: { effort: claudeEffort(depth) } } : {}),
  };
}

/** Messages API 답에서 글만 꺼낸다. 거절이면 refused */
export function readClaudeMessage(body: unknown): { text: string; refused: boolean } {
  if (typeof body !== "object" || body === null) return { text: "", refused: false };
  const b = body as { content?: unknown; stop_reason?: unknown };
  let text = "";
  for (const c of Array.isArray(b.content) ? b.content : []) {
    if (c && typeof c === "object" && c.type === "text" && typeof c.text === "string")
      text += c.text;
  }
  return { text, refused: b.stop_reason === "refusal" };
}
