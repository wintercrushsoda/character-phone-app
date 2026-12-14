import type { Timestamp } from "@core/types";
import type { DeviceKind } from "./describe";

/** 화면과 서버가 주고받는 모양. 서버(worker)와 화면(app)이 같이 쓴다. */

export interface DeviceView {
  id: string;
  name: string;
  kind: DeviceKind;
  createdAt: Timestamp;
  lastSeenAt: Timestamp;
  /** 지금 요청한 바로 그 기기인지 */
  me: boolean;
}

/** GET /api/session — 설치 안내가 어디서 시작할지 정한다 */
export interface SessionView {
  /** 이 기기가 등록돼 있으면 그 기기 */
  device: DeviceView | null;
  /** 등록된 기기 수. 0이면 아직 주인이 없다 */
  deviceCount: number;
  /** 설치 비밀번호가 정해져 있는지 (대시보드 값이든 앱에서 정한 값이든) */
  passwordSet: boolean;
  /**
   * 아직 비밀번호가 없고 배포한 지 30분이 안 됐으면, 그 30분이 끝나는 시각.
   * 이 시각 전까지 첫 화면에서 비밀번호를 정할 수 있다. 아니면 null.
   */
  setupOpenUntil: Timestamp | null;
}

/** 첫 화면에서 정하는 설치 비밀번호의 최소 길이 */
export const PASSWORD_MIN_LENGTH = 8;

/** 기기 연결 숫자 하나의 상태 (원래 기기 쪽에서 본다) */
export type JoinState = "waiting" | "requested" | "done" | "expired";

export interface JoinStartView {
  code: string;
  expiresAt: Timestamp;
}

export interface JoinStatusView {
  state: JoinState;
  /** 새 기기가 요청했으면 그 기기 이름 */
  requester: { name: string; kind: DeviceKind } | null;
  expiresAt: Timestamp;
}

/** 새 기기 쪽에서 보는 상태 */
export type JoinRequestState = "pending" | "approved" | "denied" | "expired";

export interface JoinRequestView {
  requestId: string;
  /** 이 값을 가진 기기만 결과를 받을 수 있다 */
  secret: string;
}

/** 서버가 돌려주는 오류 이름. 화면이 이 이름으로 글귀를 고른다. */
export type ApiErrorCode =
  | "not-found"
  | "bad-request"
  | "bad-origin"
  | "not-signed-in"
  | "password-not-set"
  | "password-already-set"
  | "password-too-short"
  | "setup-closed"
  | "wrong-password"
  | "too-many-tries"
  | "wrong-code"
  | "code-expired"
  | "code-busy"
  | "is-self";

export interface ApiError {
  ok: false;
  error: ApiErrorCode;
  /** too-many-tries일 때 몇 초 뒤에 다시 해 볼 수 있는지 */
  retryAfter?: number;
}
