import type {
  ApiErrorCode,
  DeviceView,
  JoinRequestState,
  JoinRequestView,
  JoinStartView,
  JoinStatusView,
  SessionView,
} from "@core/devices";

/**
 * 기기 등록·연결 서버 주소를 부르는 곳 (주소 목록: src/worker/routes/README.md).
 * 실패는 던지지 않고 `{ ok: false, error }`로 돌려준다. 화면은 error 이름으로 글귀를 고른다.
 * 서버에 닿지 못했으면 error는 "offline".
 */
export type Failure = { ok: false; error: ApiErrorCode | "offline"; retryAfter?: number };
export type Result<T> = ({ ok: true } & T) | Failure;

async function call<T extends object>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<Result<T>> {
  try {
    const res = await fetch(path, {
      method: init.method ?? "GET",
      headers: {
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
    });
    const body = (await res.json()) as Result<T>;
    return body;
  } catch {
    return { ok: false, error: "offline" };
  }
}

export const getSession = () => call<SessionView>("/api/session");

export const register = (password: string) =>
  call<{ device: DeviceView }>("/api/setup/register", { method: "POST", body: { password } });

/** 첫 화면에서 설치 비밀번호를 정하고 이 기기를 등록 (배포 뒤 30분 안, 아직 없을 때만) */
export const setPassword = (password: string) =>
  call<{ device: DeviceView }>("/api/setup/password", { method: "POST", body: { password } });

export const listDevices = () => call<{ devices: DeviceView[] }>("/api/devices");

export const removeDevice = (id: string) =>
  call<object>(`/api/devices/${encodeURIComponent(id)}`, { method: "DELETE" });

/** 원래 기기: 연결 숫자 만들기 (5분) */
export const startJoin = () => call<JoinStartView>("/api/pair-device/start", { method: "POST" });

/** 원래 기기: 새 기기가 요청했는지 보기 */
export const joinStatus = (code: string) =>
  call<JoinStatusView>(`/api/pair-device/${encodeURIComponent(code)}`);

/** 원래 기기: 허락·거절 */
export const answerJoin = (code: string, allow: boolean) =>
  call<{ device?: DeviceView }>(`/api/pair-device/${encodeURIComponent(code)}/answer`, {
    method: "POST",
    body: { allow },
  });

/** 새 기기: 숫자로 연결 요청 */
export const requestJoin = (code: string) =>
  call<JoinRequestView>("/api/pair-device/join", { method: "POST", body: { code } });

/** 새 기기: 결과 받기. 허락되면 서버가 기기 쿠키를 넣어 준다 */
export const checkJoin = (req: JoinRequestView) =>
  call<{ state: JoinRequestState }>(`/api/pair-device/join/${encodeURIComponent(req.requestId)}`, {
    headers: { "X-Join-Secret": req.secret },
  });
