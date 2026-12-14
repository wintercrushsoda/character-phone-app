import { describeDevice, normalizeJoinCode } from "@core/devices";
import type { PullView, RecordChange } from "@core/sync";
import type { Env } from "@worker/env";
import { DEVICE_COOKIE, deviceCookie, isSameOrigin, readCookie } from "@worker/security";
import { handleAi } from "./ai";
import { fail, failWith, ok, readBody } from "./http";
import { handleInstall } from "./install";
import { dropDeletedPhotos, handlePhotos } from "./photos";

/** 계정 저장소는 하나뿐이라 이름으로 바로 찾는다 */
const account = (env: Env) => env.ACCOUNT.get(env.ACCOUNT.idFromName("account"));
const labelOf = (request: Request) => describeDevice(request.headers.get("User-Agent") ?? "");

const JOIN_STATUS = /^\/api\/pair-device\/(\d{6})$/;
const JOIN_ANSWER = /^\/api\/pair-device\/(\d{6})\/answer$/;
const JOIN_CHECK = /^\/api\/pair-device\/join\/([A-Za-z0-9_-]{8,40})$/;
const DEVICE_ONE = /^\/api\/devices\/([A-Za-z0-9_-]{4,40})$/;

/**
 * `/api/*` 요청을 처리한다. 기기 연결 주소는 `pair-device`로 쓴다
 * (데이터 단위 "페어"와 헷갈리지 않게, ARCHITECTURE.md 참고).
 */
export async function handleApi(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;
  if (!isSameOrigin(request)) return fail("bad-origin");

  if (pathname === "/api/health") return ok();

  // 홈 화면 설치 정보 (S-01): 로그인 없이, 저장소를 읽지 않는다
  if (pathname.startsWith("/api/install/")) return handleInstall(request) ?? fail("not-found");

  const acc = account(env);
  const token = readCookie(request, DEVICE_COOKIE);

  if (pathname === "/api/session" && method === "GET") {
    return ok({ ...(await acc.session(token)) });
  }

  if (pathname === "/api/setup/register" && method === "POST") {
    const body = await readBody<{ password: string }>(request);
    if (typeof body?.password !== "string" || body.password === "") return fail("bad-request");
    const res = await acc.register(body.password, labelOf(request));
    if (!res.ok) return failWith(res);
    return ok({ device: res.device }, { "Set-Cookie": deviceCookie(res.token) });
  }

  // 첫 화면에서 설치 비밀번호 정하기 (배포 뒤 30분 안, 아직 비밀번호가 없을 때만)
  if (pathname === "/api/setup/password" && method === "POST") {
    const body = await readBody<{ password: string }>(request);
    if (typeof body?.password !== "string" || body.password.length > 200)
      return fail("bad-request");
    const res = await acc.setPassword(body.password, labelOf(request));
    if (!res.ok) return failWith(res);
    return ok({ device: res.device }, { "Set-Cookie": deviceCookie(res.token) });
  }

  // 새 기기 쪽: 아직 등록 전이라 로그인 없이 받는다
  if (pathname === "/api/pair-device/join" && method === "POST") {
    const body = await readBody<{ code: string }>(request);
    const code = typeof body?.code === "string" ? normalizeJoinCode(body.code) : null;
    if (!code) return fail("bad-request");
    const res = await acc.requestJoin(code, labelOf(request));
    if (!res.ok) return failWith(res);
    return ok({ requestId: res.requestId, secret: res.secret });
  }
  const check = pathname.match(JOIN_CHECK);
  if (check?.[1] && method === "GET") {
    const secret = request.headers.get("X-Join-Secret") ?? "";
    const res = await acc.checkJoin(check[1], secret);
    if (!res.ok) return failWith(res);
    if (res.state === "approved" && res.token)
      return ok({ state: res.state }, { "Set-Cookie": deviceCookie(res.token) });
    return ok({ state: res.state });
  }

  // 여기부터는 등록된 기기만
  const me = await acc.deviceFor(token);
  if (!me) return fail("not-signed-in");

  if (pathname.startsWith("/api/ai/")) {
    const res = await handleAi(request, env, acc);
    if (res) return res;
  }

  // 여러 기기 동기화 (D-03)
  if (pathname === "/api/sync" && method === "GET") {
    const since = Number(new URL(request.url).searchParams.get("since") ?? "0");
    // 기록 값은 아무 JSON이라 RPC 타입이 좁혀지지 않는다. 모양은 core/sync의 PullView
    const view = (await acc.syncPull(Number.isFinite(since) ? since : 0)) as unknown as PullView;
    return ok({ ...view });
  }
  if (pathname === "/api/sync" && method === "POST") {
    const body = await readBody<{ changes: unknown }>(request);
    const res = await acc.syncPush(body?.changes);
    if (!res.ok) return failWith(res);
    await dropDeletedPhotos(env, body?.changes as RecordChange[]);
    return ok({ seq: res.seq });
  }
  // 먼저 톡 (I-05): 이 기기의 AI 설정(키 빼고)과 시간대를 서버에 알려 둔다
  // 푸시 알림 (I-06): 공개 열쇠 받기 · 이 기기 구독 넣기·빼기
  if (pathname === "/api/push/key" && method === "GET") {
    return ok({ key: await acc.pushKey() });
  }
  if (pathname === "/api/push/subscription" && method === "PUT") {
    const body = await readBody<object>(request);
    const origin = new URL(request.url).origin;
    return (await acc.putPushSub(me.id, body, origin)) ? ok() : fail("bad-request");
  }
  if (pathname === "/api/push/subscription" && method === "DELETE") {
    await acc.removePushSub(me.id);
    return ok();
  }
  if (pathname === "/api/first-talk" && method === "GET") {
    return ok({ limits: await acc.firstTalkLimits() });
  }
  if (pathname === "/api/first-talk" && method === "PUT") {
    const body = await readBody<object>(request);
    return (await acc.setFirstTalk(body)) ? ok() : fail("bad-request");
  }
  if (pathname === "/api/sync/live" && method === "GET") {
    if (request.headers.get("Upgrade") !== "websocket") return fail("bad-request");
    const forward = new Request(request);
    forward.headers.set("X-Device-Id", me.id);
    return acc.fetch(forward);
  }

  if (pathname.startsWith("/api/photos/")) {
    const res = await handlePhotos(request, env);
    if (res) return res;
  }

  if (pathname === "/api/devices" && method === "GET") {
    return ok({ devices: await acc.listDevices(me.id) });
  }
  const one = pathname.match(DEVICE_ONE);
  if (one?.[1] && method === "DELETE") {
    const res = await acc.removeDevice(me.id, one[1]);
    return res.ok ? ok() : failWith(res);
  }

  if (pathname === "/api/pair-device/start" && method === "POST") {
    return ok({ ...(await acc.startJoin(me.id)) });
  }
  const status = pathname.match(JOIN_STATUS);
  if (status?.[1] && method === "GET") {
    const res = await acc.joinStatus(me.id, status[1]);
    if (!res.ok) return failWith(res);
    const { ok: _ok, ...view } = res;
    return ok(view);
  }
  const answer = pathname.match(JOIN_ANSWER);
  if (answer?.[1] && method === "POST") {
    const body = await readBody<{ allow: boolean }>(request);
    if (typeof body?.allow !== "boolean") return fail("bad-request");
    const res = await acc.answerJoin(me.id, answer[1], body.allow);
    return res.ok ? ok({ device: res.device }) : failWith(res);
  }

  return fail("not-found");
}
