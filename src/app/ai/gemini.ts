import {
  AiError,
  GEMINI_BASE,
  geminiBody,
  geminiErrorKind,
  geminiModelsFrom,
  type ModelOption,
  readGeminiChunk,
} from "@core/ai";
import type { TokenCounts } from "@core/types";
import { readGeminiUsage } from "@core/usage";
import { proxyBase, SERVER_MODE } from "./mode";
import type { StreamOpts } from "./types";

/**
 * ① 바로 쓰기: 화면에서 Gemini에 바로 보낸다. 키는 주소가 아니라 머리글(x-goog-api-key)에 넣는다.
 * ② 내 서버: 우리 서버로 보내고 서버가 키를 붙인다 (A-08). 키 머리글은 보내지 않는다.
 */
async function call(key: string, path: string, init: RequestInit = {}): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${SERVER_MODE ? proxyBase("gemini") : GEMINI_BASE}${path}`, {
      ...init,
      headers: SERVER_MODE
        ? { "content-type": "application/json" }
        : { "content-type": "application/json", "x-goog-api-key": key },
    });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new AiError("offline");
  }
  if (res.status === 428) throw new AiError("nokey");
  if (!res.ok) {
    const body: unknown = await res.json().catch(() => null);
    throw new AiError(geminiErrorKind(res.status, body));
  }
  return res;
}

/** 키 확인 (A-05) + 쓸 수 있는 모델 목록. 돈이 들지 않는다 */
export async function checkGemini(key: string): Promise<ModelOption[]> {
  const res = await call(key, "/models?pageSize=1000");
  return geminiModelsFrom(await res.json().catch(() => null));
}

/** 답장 받기 (A-04). 서버가 보내는 조각(SSE)을 한 줄씩 읽어 글을 이어 붙인다 */
export async function streamGemini(opts: StreamOpts): Promise<string> {
  const res = await call(
    opts.key,
    `/models/${encodeURIComponent(opts.model)}:streamGenerateContent?alt=sse`,
    {
      method: "POST",
      body: JSON.stringify(geminiBody(opts.prompt, opts.depth)),
      signal: opts.signal,
    },
  );
  const reader = res.body?.getReader();
  if (!reader) throw new AiError("other");
  const decoder = new TextDecoder();
  let buffer = "";
  let text = "";
  let blocked = false;
  // 사용량은 조각마다 지금까지의 합계로 온다. 마지막 것을 쓴다
  let usage: TokenCounts | null = null;
  const take = (line: string) => {
    if (!line.startsWith("data:")) return;
    let chunk: unknown;
    try {
      chunk = JSON.parse(line.slice(5));
    } catch {
      return;
    }
    const got = readGeminiChunk(chunk);
    usage = readGeminiUsage((chunk as { usageMetadata?: unknown } | null)?.usageMetadata) ?? usage;
    if (got.blocked) blocked = true;
    if (got.text) {
      text += got.text;
      opts.onText(text);
    }
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) take(line);
    }
    take(buffer);
  } catch (e) {
    if (opts.signal.aborted) throw e;
    throw new AiError("offline");
  }
  if (usage) opts.onUsage?.(opts.model, usage);
  if (blocked) throw new AiError("refused");
  return text;
}
