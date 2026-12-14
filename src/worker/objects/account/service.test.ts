import { describe, expect, it } from "vitest";
import { AccountService } from "./service";
import { MemoryStore } from "./store";

const PHONE = { name: "Android · Chrome", kind: "phone" as const };
const IPHONE = { name: "iPhone · Safari", kind: "phone" as const };

function setup(password: string | undefined = "maru-0412") {
  let now = 1_000_000;
  const svc = new AccountService(new MemoryStore(), {
    installPassword: () => password,
    deployedAt: () => undefined,
    now: () => now,
  });
  return { svc, tick: (ms: number) => (now += ms) };
}

async function registered() {
  const t = setup();
  const res = await t.svc.register("maru-0412", PHONE);
  if (!res.ok) throw new Error(res.error);
  return { ...t, token: res.token, me: res.device };
}

describe("설치 비밀번호로 등록", () => {
  it("맞으면 기기를 만들고 토큰으로 다시 찾는다", async () => {
    const { svc, token, me } = await registered();
    expect(me).toMatchObject({ name: "Android · Chrome", me: true });
    expect((await svc.deviceFor(token))?.id).toBe(me.id);
    expect(await svc.deviceFor("other")).toBeNull();
    expect(await svc.session(token)).toMatchObject({ deviceCount: 1, passwordSet: true });
  });

  it("비밀번호가 없으면 아무도 등록할 수 없다", async () => {
    const { svc } = setup("");
    expect(await svc.register("x", PHONE)).toEqual({ ok: false, error: "password-not-set" });
    expect((await svc.session(null)).passwordSet).toBe(false);
  });

  it("10분에 5번 틀리면 잠기고, 10분 뒤 풀린다", async () => {
    const { svc, tick } = setup();
    for (let i = 0; i < 4; i++)
      expect(await svc.register("no", PHONE)).toMatchObject({ error: "wrong-password" });
    expect(await svc.register("no", PHONE)).toMatchObject({ error: "too-many-tries" });
    // 잠긴 동안에는 맞는 비밀번호도 받지 않는다
    const locked = await svc.register("maru-0412", PHONE);
    expect(locked).toMatchObject({ error: "too-many-tries" });
    expect(locked.ok === false && locked.retryAfter).toBeGreaterThan(0);
    tick(10 * 60 * 1000 + 1);
    expect((await svc.register("maru-0412", PHONE)).ok).toBe(true);
  });
});

describe("첫 화면에서 비밀번호 정하기", () => {
  function fresh(envPassword: string | undefined = undefined) {
    let now = 5_000_000;
    const deployed = 4_000_000;
    const svc = new AccountService(new MemoryStore(), {
      installPassword: () => envPassword,
      deployedAt: () => deployed,
      now: () => now,
    });
    return { svc, at: (ms: number) => (now = deployed + ms) };
  }

  it("배포 뒤 30분 안이면 정하고 이 기기를 등록한다. 한 번 정하면 잠긴다", async () => {
    const { svc } = fresh();
    expect((await svc.session(null)).setupOpenUntil).toBe(4_000_000 + 30 * 60 * 1000);
    expect(await svc.setPassword("short", PHONE)).toMatchObject({ error: "password-too-short" });
    const res = await svc.setPassword("long-enough-1", PHONE);
    if (!res.ok) throw new Error(res.error);
    expect(await svc.session(res.token)).toMatchObject({
      passwordSet: true,
      setupOpenUntil: null,
      deviceCount: 1,
    });
    expect(await svc.setPassword("someone-else", IPHONE)).toMatchObject({
      error: "password-already-set",
    });
    // 정한 비밀번호로 다른 기기를 등록할 수 있다
    expect(await svc.register("nope-nope", IPHONE)).toMatchObject({ error: "wrong-password" });
    expect((await svc.register("long-enough-1", IPHONE)).ok).toBe(true);
  });

  it("30분이 지나면 정할 수 없다", async () => {
    const { svc, at } = fresh();
    at(30 * 60 * 1000);
    expect((await svc.session(null)).setupOpenUntil).toBeNull();
    expect(await svc.setPassword("long-enough-1", PHONE)).toMatchObject({ error: "setup-closed" });
  });

  it("배포 시각을 모르면 닫혀 있다", async () => {
    const { svc } = setup("");
    expect((await svc.session(null)).setupOpenUntil).toBeNull();
    expect(await svc.setPassword("long-enough-1", PHONE)).toMatchObject({ error: "setup-closed" });
  });

  it("대시보드 값이 있으면 정하기는 닫히고 그 값만 통한다", async () => {
    const { svc } = fresh("dash-board-pw");
    expect((await svc.session(null)).setupOpenUntil).toBeNull();
    expect(await svc.setPassword("long-enough-1", PHONE)).toMatchObject({
      error: "password-already-set",
    });
    expect((await svc.register("dash-board-pw", PHONE)).ok).toBe(true);
  });

  it("앱에서 정한 뒤 대시보드 값을 넣으면 대시보드 값이 앞선다 (잊었을 때)", async () => {
    let envPw: string | undefined;
    const svc = new AccountService(new MemoryStore(), {
      installPassword: () => envPw,
      deployedAt: () => 0,
      now: () => 1,
    });
    expect((await svc.setPassword("first-chosen", PHONE)).ok).toBe(true);
    envPw = "dash-board-pw";
    expect(await svc.register("first-chosen", IPHONE)).toMatchObject({ error: "wrong-password" });
    expect((await svc.register("dash-board-pw", IPHONE)).ok).toBe(true);
  });

  it("AI 키 열쇠는 한 번 만들면 그대로다", async () => {
    const { svc } = setup();
    const k = await svc.sealKey();
    expect(k.length).toBeGreaterThan(30);
    expect(await svc.sealKey()).toBe(k);
  });
});

describe("기기 목록", () => {
  it("다른 기기는 뺄 수 있지만 이 기기는 못 뺀다", async () => {
    const { svc, me, tick } = await registered();
    tick(1000);
    const other = await svc.register("maru-0412", IPHONE);
    if (!other.ok) throw new Error();
    expect((await svc.listDevices(me.id)).map((d) => [d.name, d.me])).toEqual([
      ["Android · Chrome", true],
      ["iPhone · Safari", false],
    ]);
    expect(await svc.removeDevice(me.id, me.id)).toEqual({ ok: false, error: "is-self" });
    expect(await svc.removeDevice(me.id, other.device.id)).toEqual({ ok: true });
    // 뺀 기기의 토큰은 더 이상 통하지 않는다
    expect(await svc.deviceFor(other.token)).toBeNull();
  });
});

describe("새 기기 연결 (QR · 숫자 6자리)", () => {
  it("요청 → 원래 기기가 허락 → 새 기기가 토큰을 한 번만 받는다", async () => {
    const { svc, me } = await registered();
    const { code } = await svc.startJoin(me.id);
    expect(code).toMatch(/^\d{6}$/);
    expect(await svc.joinStatus(me.id, code)).toMatchObject({ state: "waiting", requester: null });

    const req = await svc.requestJoin(code, IPHONE);
    if (!req.ok) throw new Error(req.error);
    expect(await svc.checkJoin(req.requestId, req.secret)).toEqual({ ok: true, state: "pending" });
    expect(await svc.joinStatus(me.id, code)).toMatchObject({
      state: "requested",
      requester: { name: "iPhone · Safari" },
    });
    // 같은 숫자로 다른 기기가 끼어들 수 없다
    expect(await svc.requestJoin(code, PHONE)).toMatchObject({ error: "code-busy" });
    // 비밀값이 틀리면 결과를 주지 않는다
    expect(await svc.checkJoin(req.requestId, "guess")).toMatchObject({ error: "not-found" });

    const ans = await svc.answerJoin(me.id, code, true);
    expect(ans.ok && ans.device?.name).toBe("iPhone · Safari");
    const got = await svc.checkJoin(req.requestId, req.secret);
    expect(got).toMatchObject({ ok: true, state: "approved" });
    const token = got.ok ? got.token : undefined;
    expect((await svc.deviceFor(token ?? null))?.name).toBe("iPhone · Safari");
    // 두 번째로 물으면 이미 끝난 것
    expect(await svc.checkJoin(req.requestId, req.secret)).toEqual({ ok: true, state: "expired" });
    expect(await svc.listDevices(me.id)).toHaveLength(2);
  });

  it("거절하면 기기가 생기지 않는다", async () => {
    const { svc, me } = await registered();
    const { code } = await svc.startJoin(me.id);
    const req = await svc.requestJoin(code, IPHONE);
    if (!req.ok) throw new Error();
    await svc.answerJoin(me.id, code, false);
    expect(await svc.checkJoin(req.requestId, req.secret)).toEqual({ ok: true, state: "denied" });
    expect(await svc.listDevices(me.id)).toHaveLength(1);
  });

  it("5분이 지나면 숫자가 사라진다", async () => {
    const { svc, me, tick } = await registered();
    const { code } = await svc.startJoin(me.id);
    tick(5 * 60 * 1000 + 1);
    expect(await svc.joinStatus(me.id, code)).toMatchObject({ state: "expired" });
    expect(await svc.requestJoin(code, IPHONE)).toMatchObject({ error: "wrong-code" });
  });

  it("새 숫자를 만들면 전 숫자는 사라진다", async () => {
    const { svc, me } = await registered();
    const first = await svc.startJoin(me.id);
    const second = await svc.startJoin(me.id);
    expect(await svc.requestJoin(first.code, IPHONE)).toMatchObject({ error: "wrong-code" });
    expect((await svc.requestJoin(second.code, IPHONE)).ok).toBe(true);
  });

  it("없는 숫자는 10분에 10번까지만 넣어 볼 수 있다", async () => {
    const { svc, me } = await registered();
    const { code } = await svc.startJoin(me.id);
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 10; i++)
      expect(await svc.requestJoin(wrong, IPHONE)).toMatchObject({ error: "wrong-code" });
    expect(await svc.requestJoin(code, IPHONE)).toMatchObject({ error: "too-many-tries" });
  });

  it("남의 숫자는 볼 수도 답할 수도 없다", async () => {
    const { svc, me } = await registered();
    const other = await svc.register("maru-0412", PHONE);
    if (!other.ok) throw new Error();
    const { code } = await svc.startJoin(me.id);
    expect(await svc.joinStatus(other.device.id, code)).toMatchObject({ error: "not-found" });
    expect(await svc.answerJoin(other.device.id, code, true)).toMatchObject({ error: "not-found" });
  });
});
