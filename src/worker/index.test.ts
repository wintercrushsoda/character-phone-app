import { AccountService, MemoryStore } from "@worker/objects";
import { describe, expect, it } from "vitest";
import type { Env } from "./env";
import worker from "./index";

/** 가짜 Cloudflare 연결: 계정 저장소는 메모리에서 바로 부른다 */
function makeEnv(password = "maru-0412") {
  const service = new AccountService(new MemoryStore(), {
    installPassword: () => password,
    deployedAt: () => undefined,
    now: () => Date.now(),
  });
  return {
    ASSETS: { fetch: async () => new Response("asset") },
    ACCOUNT: { idFromName: () => "account", get: () => service },
  } as unknown as Env;
}

const ORIGIN = "https://example.com";
const UA_PHONE = "Mozilla/5.0 (Linux; Android 10; K) Chrome/158.0.0.0 Mobile Safari/537.36";
const UA_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile/15E148 Safari/604.1";

function client(env: Env, ua = UA_PHONE) {
  let cookie = "";
  return async (
    path: string,
    init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
  ) => {
    const method = init.method ?? (init.body ? "POST" : "GET");
    const headers: Record<string, string> = { "User-Agent": ua, ...init.headers };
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
    return { status: res.status, body: (await res.json()) as Record<string, unknown>, cookie: set };
  };
}

describe("worker", () => {
  it("/api/health는 ok를 돌려준다", async () => {
    const res = await worker.fetch(new Request(`${ORIGIN}/api/health`), makeEnv());
    expect(await res.json()).toEqual({ ok: true });
  });

  it("모르는 /api 주소는 404, 나머지는 화면 파일로", async () => {
    const env = makeEnv();
    const call = client(env);
    await call("/api/setup/register", { body: { password: "maru-0412" } });
    expect((await call("/api/nope")).status).toBe(404);
    expect(await (await worker.fetch(new Request(`${ORIGIN}/p/abc/`), env)).text()).toBe("asset");
  });

  it("홈 화면 설치 정보는 등록 없이, 주소에 담긴 이름·색으로 만든다 (S-01)", async () => {
    const env = makeEnv();
    const q = "phone=ph_ria&name=%EB%A6%AC%EC%95%84%EC%9D%98%20%ED%8F%B0&bg=%233D7350&fg=%23C7E0CF";
    const res = await worker.fetch(new Request(`${ORIGIN}/api/install/manifest?${q}`), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("application/manifest+json");
    const m = (await res.json()) as Record<string, unknown>;
    expect(m).toMatchObject({ name: "리아의 폰", id: "/p/ph_ria/", scope: "/p/ph_ria/" });

    const icon = await worker.fetch(
      new Request(`${ORIGIN}/api/install/icon.svg?letter=%3Cscript%3E&bg=%233D7350&fg=x`),
      env,
    );
    const svg = await icon.text();
    expect(icon.headers.get("Content-Type")).toContain("image/svg+xml");
    expect(svg).not.toContain("<script>");
    expect(svg).toContain('fill="#3D7350"');
    expect((await worker.fetch(new Request(`${ORIGIN}/api/install/nope`), env)).status).toBe(404);
  });

  it("다른 사이트에서 온 바꾸는 요청은 막는다", async () => {
    const res = await worker.fetch(
      new Request(`${ORIGIN}/api/setup/register`, {
        method: "POST",
        headers: { Origin: "https://evil.dev" },
        body: JSON.stringify({ password: "maru-0412" }),
      }),
      makeEnv(),
    );
    expect(res.status).toBe(403);
  });

  it("등록 전에는 기기 목록을 볼 수 없다", async () => {
    const call = client(makeEnv());
    expect((await call("/api/devices")).status).toBe(401);
    expect((await call("/api/session")).body).toMatchObject({
      device: null,
      deviceCount: 0,
      passwordSet: true,
    });
  });

  it("비밀번호로 등록하면 화면이 못 읽는 쿠키가 생기고, 기기 목록이 보인다", async () => {
    const call = client(makeEnv());
    expect((await call("/api/setup/register", { body: { password: "nope" } })).status).toBe(401);
    const res = await call("/api/setup/register", { body: { password: "maru-0412" } });
    expect(res.status).toBe(200);
    expect(res.cookie).toContain("HttpOnly");
    const list = await call("/api/devices");
    expect(list.body.devices).toMatchObject([{ name: "Android · Chrome", me: true }]);
  });

  it("QR 연결: 새 기기 요청 → 허락 → 새 기기에 쿠키", async () => {
    const env = makeEnv();
    const owner = client(env);
    const fresh = client(env, UA_IPHONE);
    await owner("/api/setup/register", { body: { password: "maru-0412" } });

    const start = await owner("/api/pair-device/start", { method: "POST" });
    const code = String(start.body.code);
    const req = await fresh("/api/pair-device/join", {
      body: { code: `${code.slice(0, 3)} ${code.slice(3)}` },
    });
    expect(req.status).toBe(200);
    const check = () =>
      fresh(`/api/pair-device/join/${req.body.requestId}`, {
        headers: { "X-Join-Secret": String(req.body.secret) },
      });
    expect((await check()).body).toMatchObject({ state: "pending" });

    expect((await owner(`/api/pair-device/${code}`)).body).toMatchObject({
      state: "requested",
      requester: { name: "iPhone · Safari" },
    });
    expect((await owner(`/api/pair-device/${code}/answer`, { body: { allow: true } })).status).toBe(
      200,
    );

    const done = await check();
    expect(done.body).toMatchObject({ state: "approved" });
    expect(done.cookie).toContain("cp_device=");
    const list = await fresh("/api/devices");
    expect(list.body.devices).toMatchObject([
      { name: "Android · Chrome", me: false },
      { name: "iPhone · Safari", me: true },
    ]);

    // 원래 기기에서 새 기기를 뺄 수 있다
    const ids = (list.body.devices as { id: string }[]).map((d) => d.id);
    expect((await owner(`/api/devices/${ids[1]}`, { method: "DELETE" })).status).toBe(200);
    expect((await fresh("/api/devices")).status).toBe(401);
  });
});
