import type { AiApiErrorCode } from "@core/ai";
import type { ApiErrorCode } from "@core/devices";
import type { Fail } from "@worker/objects";

type ErrorCode = ApiErrorCode | AiApiErrorCode | "too-large";

const STATUS: Record<ErrorCode, number> = {
  "not-found": 404,
  "bad-request": 400,
  "bad-origin": 403,
  "not-signed-in": 401,
  "password-not-set": 503,
  "password-already-set": 409,
  "password-too-short": 400,
  "setup-closed": 403,
  "wrong-password": 401,
  "too-many-tries": 429,
  "wrong-code": 404,
  "code-expired": 410,
  "code-busy": 409,
  "is-self": 400,
  "no-ai-key": 428,
  "ai-key-wrong": 400,
  "ai-unreachable": 502,
  "too-large": 413,
};

/** 서버 답은 캐시하지 않는다 (기기마다 다른 내용) */
const NO_STORE = { "Cache-Control": "no-store" };

export function ok(data: object = {}, headers: Record<string, string> = {}): Response {
  return Response.json({ ok: true, ...data }, { headers: { ...NO_STORE, ...headers } });
}

export function fail(error: ErrorCode, retryAfter?: number): Response {
  const headers: Record<string, string> = { ...NO_STORE };
  if (retryAfter !== undefined) headers["Retry-After"] = String(retryAfter);
  return Response.json(
    retryAfter === undefined ? { ok: false, error } : { ok: false, error, retryAfter },
    { status: STATUS[error], headers },
  );
}

export const failWith = (f: Fail) => fail(f.error, f.retryAfter);

/** 요청 본문을 JSON으로 읽는다. 모양이 틀리면 null */
export async function readBody<T extends object>(request: Request): Promise<Partial<T> | null> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === "object" ? (body as Partial<T>) : null;
  } catch {
    return null;
  }
}
