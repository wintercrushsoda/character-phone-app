import { AccountService, MemoryStore } from "@worker/objects";
import { seal, unseal } from "@worker/security";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Env } from "./env";
import worker from "./index";

const ORIGIN = "https://example.com";
const PASSWORD = "maru-0412";
const CLAUDE_KEY = "sk-ant-api03-abcdefghijklmnop-a1b2";

function makeEnv(store = new MemoryStore(), password = PASSWORD) {
  const service = new AccountService(store, {
    installPassword: () => password,
    deployedAt: () => undefined,
    now: () => Date.now(),
  });
  return {
    ASSETS: { fetch: async () => new Response("asset") },
    ACCOUNT: { idFromName: () => "account", get: () => service },
    INSTALL_PASSWORD: password,
  } as unknown as Env;
}

function client(env: Env) {
  let cookie = "";
  return async (path: string, init: { method?: string; body?: unknown } = {}) => {
    const method = init.method ?? (init.body ? "POST" : "GET");
    const headers: Record<string, string> = {
      "User-Agent": "test",
      "content-type": "application/json",
    };
    if (cookie) headers.Cookie = cookie;
    if (method !== "GET") headers.Origin = ORIGIN;
    const res = await worker.fetch(
      new Request(`${ORIGIN}${path}`, {
        method,
        headers,
        body: init.body ? JSON.stringify(init.body) : undefined,
      }),
      env,
    );
    const set = res.headers.get("Set-Cookie");
    if (set) cookie = set.split(";")[0] ?? "";
    return res;
  };
}

async function signedIn(env: Env) {
  const call = client(env);
  await call("/api/setup/register", { body: { password: PASSWORD } });
  return call;
}

/** AI 회사 대신 답하는 가짜. 맞는 키만 받는다 */
function fakeUpstream() {
  const seen: { url: string; headers: Headers; body: string | null }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      const body = init.body ? await new Response(init.body).text() : null;
      seen.push({ url, headers, body });
      const key = headers.get("x-api-key") ?? headers.get("x-goog-api-key");
      if (key !== CLAUDE_KEY) return new Response("{}", { status: 401 });
      return new Response("data: hi\n\n", { headers: { "content-type": "text/event-stream" } });
    }),
  );
  return seen;
}

afterEach(() => vi.unstubAllGlobals());

describe("AI 키 잠그기", () => {
  it("같은 비밀번호로만 열린다", async () => {
    const s = await seal("secret-key", "pw-1");
    expect(JSON.stringify(s)).not.toContain("secret-key");
    expect(await unseal(s, "pw-1")).toBe("secret-key");
    expect(await unseal(s, "pw-2")).toBeNull();
  });
});

describe("/api/ai", () => {
  it("등록 안 된 기기는 못 쓴다", async () => {
    const call = client(makeEnv());
    expect((await call("/api/ai/keys")).status).toBe(401);
    expect((await call("/api/ai/claude/v1/messages", { body: {} })).status).toBe(401);
  });

  it("키를 넣으면 확인 뒤 잠가서 저장하고, 가린 모양만 보여 준다", async () => {
    fakeUpstream();
    const store = new MemoryStore();
    const call = await signedIn(makeEnv(store));

    expect(
      (await call("/api/ai/keys/claude", { method: "PUT", body: { key: "wrong" } })).status,
    ).toBe(400);

    const put = await call("/api/ai/keys/claude", { method: "PUT", body: { key: CLAUDE_KEY } });
    expect(put.status).toBe(200);
    const keys = (await (await call("/api/ai/keys")).json()) as { keys: Record<string, unknown> };
    expect(keys.keys.claude).toMatchObject({ set: true, mask: "sk-ant-••••••••a1b2" });
    expect(keys.keys.gemini).toMatchObject({ set: false });

    // 저장소 어디에도 원문이 없다
    const all = await store.list<unknown>({ prefix: "" });
    expect(JSON.stringify([...all])).not.toContain(CLAUDE_KEY);
  });

  it("AI 요청에 서버의 키를 붙여 넘기고, 화면의 쿠키는 넘기지 않는다", async () => {
    const seen = fakeUpstream();
    const call = await signedIn(makeEnv());
    expect((await call("/api/ai/claude/v1/messages", { body: { a: 1 } })).status).toBe(428);

    await call("/api/ai/keys/claude", { method: "PUT", body: { key: CLAUDE_KEY } });
    const res = await call("/api/ai/claude/v1/messages?beta=true", { body: { a: 1 } });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("data: hi\n\n");
    const last = seen.at(-1);
    expect(last?.url).toBe("https://api.anthropic.com/v1/messages?beta=true");
    expect(last?.headers.get("x-api-key")).toBe(CLAUDE_KEY);
    expect(last?.headers.get("cookie")).toBeNull();
    expect(last?.body).toBe('{"a":1}');
  });

  it("열어 둔 길 말고는 넘기지 않는다", async () => {
    fakeUpstream();
    const call = await signedIn(makeEnv());
    await call("/api/ai/keys/claude", { method: "PUT", body: { key: CLAUDE_KEY } });
    expect((await call("/api/ai/claude/v1/files")).status).toBe(404);
    expect((await call("/api/ai/openai/v1/messages", { body: {} })).status).toBe(404);
  });

  it("설치 비밀번호가 바뀌어도 키는 그대로 쓰고, 빼면 사라진다", async () => {
    fakeUpstream();
    const store = new MemoryStore();
    const call = await signedIn(makeEnv(store));
    await call("/api/ai/keys/claude", { method: "PUT", body: { key: CLAUDE_KEY } });

    const other = makeEnv(store, "new-password");
    const again = client(other);
    await again("/api/setup/register", { body: { password: "new-password" } });
    const keys = (await (await again("/api/ai/keys")).json()) as { keys: Record<string, unknown> };
    expect(keys.keys.claude).toMatchObject({ set: true });

    expect((await call("/api/ai/keys/claude", { method: "DELETE" })).status).toBe(200);
    const after = (await (await call("/api/ai/keys")).json()) as { keys: Record<string, unknown> };
    expect(after.keys.claude).toMatchObject({ set: false });
  });

  it("예전에 설치 비밀번호로 잠근 키도 연다", async () => {
    const seen = fakeUpstream();
    const store = new MemoryStore();
    await store.put("aikey:claude", {
      sealed: await seal(CLAUDE_KEY, PASSWORD),
      mask: "sk-ant-••••••••a1b2",
      updatedAt: 1,
    });
    const call = await signedIn(makeEnv(store));
    expect((await call("/api/ai/claude/v1/messages", { body: { a: 1 } })).status).toBe(200);
    expect(seen.at(-1)?.headers.get("x-api-key")).toBe(CLAUDE_KEY);
  });
});
