import Anthropic from "@anthropic-ai/sdk";
import { AiError, CLAUDE_FALLBACK_MODELS, claudeEffort, kindFromStatus, PROVIDERS } from "@core/ai";
import { readClaudeUsage } from "@core/usage";
import { proxyBase, SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import type { StreamOpts } from "./types";

/**
 * ① 바로 쓰기: 화면에서 Claude에 바로 보낸다. 키는 이 기기에만 있고 Anthropic 말고 다른 곳으로 가지 않는다.
 * ② 내 서버: 우리 서버로 보내고, 서버가 저장해 둔 키를 붙여 넘긴다 (A-08). 여기 키는 자리 채움 값이다.
 * (dangerouslyAllowBrowser: 브라우저에서 키를 쓴다는 확인. 키 주인이 자기 기기에서만 쓰는 앱이라 켠다)
 */
function client(key: string) {
  return SERVER_MODE
    ? new Anthropic({
        apiKey: SERVER_KEY_PLACEHOLDER,
        baseURL: proxyBase("claude"),
        dangerouslyAllowBrowser: true,
        maxRetries: 2,
      })
    : new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 });
}

/** SDK 오류 → 화면 안내 종류. 멈추기로 끊긴 것은 그대로 다시 던진다 */
function toAiError(e: unknown): unknown {
  if (e instanceof Anthropic.APIUserAbortError) return e;
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.APIConnectionError) return new AiError("offline");
  // 서버에 키가 없다 (428 no-ai-key)
  if (e instanceof Anthropic.APIError && e.status === 428) return new AiError("nokey");
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    return new AiError("key");
  if (e instanceof Anthropic.PaymentRequiredError || e instanceof Anthropic.RateLimitError)
    return new AiError("limit");
  if (e instanceof Anthropic.InternalServerError) return new AiError("busy");
  if (e instanceof Anthropic.APIError && typeof e.status === "number")
    return new AiError(kindFromStatus(e.status));
  return new AiError(navigator.onLine === false ? "offline" : "other");
}

/** 키 확인 (A-05). 모델 목록을 하나만 받아 본다. 돈이 들지 않는다 */
export async function checkClaude(key: string): Promise<void> {
  try {
    await client(key).models.list({ limit: 1 });
  } catch (e) {
    throw toAiError(e);
  }
}

const KNOWN = new Set(PROVIDERS.claude.models.map((m) => m.id));

/**
 * 캐시 보관 시간. 메신저 대화는 몇 분~수십 분씩 쉬었다 이어지는 일이 많아서,
 * 5분 보관이면 돌아올 때마다 앞부분을 비싸게 다시 적는다. 1시간 보관은 적을 때 값이 더 들지만
 * (입력의 2배, 5분은 1.25배) 한 번만 다시 읽어도 본전이고, 다시 읽을 때마다 보관 시간이 처음부터 다시 센다.
 */
const CACHE = { type: "ephemeral", ttl: "1h" } as const;

/**
 * 답장 받기 (A-04). 글자가 오는 대로 onText로 알린다.
 * - 지시문과 지난 대화 끝에 저장 표시(cache_control)를 달아, 다음 답장 때 같은 앞부분을 싸게 다시 쓴다.
 * - 지금 시각은 마지막 말 뒤에 따로 붙인다 (저장한 앞부분이 매번 바뀌지 않게).
 * - Opus·Sonnet 5.5는 AI가 답을 거절하면 서버가 다른 모델로 다시 답하게 한다(fallbacks).
 * - 다 받으면 실제 사용량(토큰)을 onUsage로 알린다.
 */
export async function streamClaude(opts: StreamOpts): Promise<string> {
  const { prompt } = opts;
  const cacheTurns = opts.cacheTurns ?? true;
  const last = prompt.turns.length - 1;
  const messages: Anthropic.Beta.BetaMessageParam[] = prompt.turns.map((t, i) =>
    i === last
      ? {
          role: "user",
          content: [
            // 내가 보낸 사진 (C-07): 글보다 앞에 둔다
            ...(t.images ?? []).map((img) => ({
              type: "image" as const,
              source: { type: "base64" as const, media_type: img.mediaType, data: img.data },
            })),
            cacheTurns
              ? { type: "text" as const, text: t.text, cache_control: CACHE }
              : { type: "text" as const, text: t.text },
            ...(prompt.context ? [{ type: "text" as const, text: prompt.context }] : []),
          ],
        }
      : { role: t.role, content: t.text },
  );
  const fallback = CLAUDE_FALLBACK_MODELS.includes(opts.model);
  let text = "";
  try {
    const stream = client(opts.key).beta.messages.stream(
      {
        model: opts.model,
        max_tokens: 64000,
        ...(prompt.system
          ? { system: [{ type: "text" as const, text: prompt.system, cache_control: CACHE }] }
          : {}),
        messages,
        // 직접 입력한 모델은 생각 깊이를 받지 않을 수도 있어서 정해 둔 모델에만 보낸다
        ...(KNOWN.has(opts.model) ? { output_config: { effort: claudeEffort(opts.depth) } } : {}),
        ...(fallback
          ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
          : {}),
      },
      { signal: opts.signal },
    );
    stream.on("text", (delta) => {
      text += delta;
      opts.onText(text);
    });
    const final = await stream.finalMessage();
    // 거절은 오류가 아니라 정상 응답으로 온다. 중간까지 받은 글은 버린다
    const tokens = readClaudeUsage(final.usage);
    if (tokens) opts.onUsage?.(final.model || opts.model, tokens);
    if (final.stop_reason === "refusal") throw new AiError("refused");
    return text;
  } catch (e) {
    throw toAiError(e);
  }
}
