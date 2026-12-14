import type { TokenCounts } from "@core/types";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/**
 * Claude 답의 usage → 토큰 수. 캐시에 적은 양은 5분·1시간 보관을 나눠 센다
 * (나눈 값이 없으면 모두 5분으로 본다).
 */
export function readClaudeUsage(usage: unknown): TokenCounts | null {
  if (typeof usage !== "object" || usage === null) return null;
  const u = usage as Record<string, unknown>;
  const split = (u.cache_creation ?? {}) as Record<string, unknown>;
  const write = num(u.cache_creation_input_tokens);
  const write1h = Math.min(write, num(split.ephemeral_1h_input_tokens));
  return {
    input: num(u.input_tokens),
    cacheWrite: write - write1h,
    cacheWrite1h: write1h,
    cacheRead: num(u.cache_read_input_tokens),
    output: num(u.output_tokens),
  };
}

/**
 * Gemini 답의 usageMetadata → 토큰 수. 생각한 양도 답 값으로 센다.
 * promptTokenCount에는 캐시에서 읽은 양이 들어 있어서 뺀다.
 */
export function readGeminiUsage(meta: unknown): TokenCounts | null {
  if (typeof meta !== "object" || meta === null) return null;
  const m = meta as Record<string, unknown>;
  const cached = num(m.cachedContentTokenCount);
  return {
    input: Math.max(0, num(m.promptTokenCount) - cached),
    cacheWrite: 0,
    cacheWrite1h: 0,
    cacheRead: cached,
    output: num(m.candidatesTokenCount) + num(m.thoughtsTokenCount),
  };
}
