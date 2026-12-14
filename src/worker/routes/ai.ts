import {
  type AiKeysView,
  type AiKeyView,
  GEMINI_BASE,
  isProviderId,
  kindFromStatus,
  maskKey,
  type ProviderId,
} from "@core/ai";
import type { Env } from "@worker/env";
import type { AccountObject } from "@worker/objects";
import { openSealed, seal } from "@worker/security";
import { fail, ok, readBody } from "./http";

/**
 * ② 내 서버의 AI 키 (A-08). 등록된 기기만 여기까지 온다.
 *
 * - `/api/ai/keys`: 키 넣기·빼기·상태 보기. 키 원문은 받아서 잠근 뒤 저장하고 다시 내보내지 않는다.
 * - `/api/ai/claude/...`, `/api/ai/gemini/...`: 화면이 보낸 요청에 서버의 키를 붙여 AI 회사로 넘긴다.
 *   화면 쪽 코드(SDK)는 주소만 바꾸면 그대로 쓸 수 있다.
 */

type Account = Pick<AccountObject, "getAiKey" | "putAiKey" | "removeAiKey" | "sealKey">;

const UPSTREAM: Record<ProviderId, string> = {
  claude: "https://api.anthropic.com",
  gemini: GEMINI_BASE,
};

/** 넘겨도 되는 길만 연다 (키로 다른 일을 하지 못하게) */
const ALLOWED: Record<ProviderId, { method: string; path: RegExp }[]> = {
  claude: [
    { method: "GET", path: /^\/v1\/models$/ },
    { method: "POST", path: /^\/v1\/messages$/ },
  ],
  gemini: [
    { method: "GET", path: /^\/models$/ },
    { method: "POST", path: /^\/models\/[A-Za-z0-9._%-]+:streamGenerateContent$/ },
  ],
};

/** 화면에서 받아 AI 회사로 넘기는 머리글. 쿠키·키 같은 건 넘기지 않는다 */
const PASS_REQUEST = ["content-type", "accept", "anthropic-version", "anthropic-beta"];
/** AI 회사 답에서 화면으로 돌려주는 머리글 */
const PASS_RESPONSE = ["content-type", "retry-after", "request-id"];

const KEY_ONE = /^\/api\/ai\/keys\/([a-z]+)$/;
const PROXY = /^\/api\/ai\/([a-z]+)(\/.*)$/;

/** 키를 AI 회사에 한 번 보내 보고 받아 주는지 본다 */
async function checkWithProvider(
  p: ProviderId,
  key: string,
): Promise<"ok" | "wrong" | "unreachable"> {
  let res: Response;
  try {
    res =
      p === "claude"
        ? await fetch(`${UPSTREAM.claude}/v1/models?limit=1`, {
            headers: { "x-api-key": key, "anthropic-version": "2023-06-01" },
          })
        : await fetch(`${UPSTREAM.gemini}/models?pageSize=1`, {
            headers: { "x-goog-api-key": key },
          });
  } catch {
    return "unreachable";
  }
  if (res.ok) return "ok";
  const kind = kindFromStatus(res.status);
  // 한도에 걸렸다는 건 키 자체는 맞다는 뜻
  if (kind === "limit") return "ok";
  if (kind === "key") return "wrong";
  // Gemini는 틀린 키에 400을 준다
  if (p === "gemini" && res.status === 400) return "wrong";
  return "unreachable";
}

/** 잠근 AI 키를 연다 (예전 방식으로 잠근 키도) */
async function openKey(acc: Account, env: Env, p: ProviderId): Promise<string | null> {
  const rec = await acc.getAiKey(p);
  if (!rec) return null;
  return openSealed(rec.sealed, await acc.sealKey(), env.INSTALL_PASSWORD);
}

async function viewOf(acc: Account, env: Env, p: ProviderId): Promise<AiKeyView> {
  const rec = await acc.getAiKey(p);
  const usable = rec ? (await openKey(acc, env, p)) !== null : false;
  return usable && rec
    ? { set: true, mask: rec.mask, updatedAt: rec.updatedAt }
    : { set: false, mask: "", updatedAt: null };
}

async function proxy(
  request: Request,
  p: ProviderId,
  path: string,
  key: string,
): Promise<Response> {
  const url = new URL(request.url);
  const query = new URLSearchParams(url.search);
  query.delete("key"); // 주소에 키를 넣는 옛 방식은 막는다
  const qs = query.toString();
  const headers = new Headers();
  for (const name of PASS_REQUEST) {
    const v = request.headers.get(name);
    if (v) headers.set(name, v);
  }
  if (p === "claude") headers.set("x-api-key", key);
  else headers.set("x-goog-api-key", key);

  let res: Response;
  try {
    res = await fetch(`${UPSTREAM[p]}${path}${qs ? `?${qs}` : ""}`, {
      method: request.method,
      headers,
      body: request.method === "GET" ? undefined : request.body,
    });
  } catch {
    return fail("ai-unreachable");
  }
  const out = new Headers({ "Cache-Control": "no-store" });
  for (const name of PASS_RESPONSE) {
    const v = res.headers.get(name);
    if (v) out.set(name, v);
  }
  // 받은 글을 그대로 흘려보낸다 (스트리밍이 끊기지 않게)
  return new Response(res.body, { status: res.status, headers: out });
}

/** `/api/ai/*`를 처리한다. 다른 주소면 null */
export async function handleAi(request: Request, env: Env, acc: Account): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  const method = request.method;

  if (pathname === "/api/ai/keys" && method === "GET") {
    const keys: AiKeysView = {
      claude: await viewOf(acc, env, "claude"),
      gemini: await viewOf(acc, env, "gemini"),
    };
    return ok({ keys });
  }

  const one = pathname.match(KEY_ONE);
  if (one?.[1]) {
    const p = one[1];
    if (!isProviderId(p)) return fail("not-found");
    if (method === "DELETE") {
      await acc.removeAiKey(p);
      return ok();
    }
    if (method === "PUT") {
      const body = await readBody<{ key: string }>(request);
      const key = typeof body?.key === "string" ? body.key.trim() : "";
      if (!key || key.length > 500) return fail("bad-request");
      const check = await checkWithProvider(p, key);
      if (check === "wrong") return fail("ai-key-wrong");
      if (check === "unreachable") return fail("ai-unreachable");
      await acc.putAiKey(p, {
        sealed: await seal(key, await acc.sealKey()),
        mask: maskKey(key),
        updatedAt: Date.now(),
      });
      return ok({ key: await viewOf(acc, env, p) });
    }
    return fail("not-found");
  }

  const px = pathname.match(PROXY);
  if (px?.[1] && px[2]) {
    const p = px[1];
    const path = px[2];
    if (!isProviderId(p)) return fail("not-found");
    if (!ALLOWED[p].some((a) => a.method === method && a.path.test(path))) return fail("not-found");
    const key = await openKey(acc, env, p);
    if (!key) return fail("no-ai-key");
    return proxy(request, p, path, key);
  }

  return null;
}
