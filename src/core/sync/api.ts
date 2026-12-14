import type { RecordChange } from "./records";

/** 화면 ↔ 서버 동기화 주고받는 모양 (`/api/sync`) */

/** POST /api/sync — 내 변경 보내기 */
export interface PushBody {
  changes: RecordChange[];
}
export interface PushView {
  /** 서버의 지금 번호 */
  seq: number;
}

/** GET /api/sync?since=<번호> — 그 번호 뒤에 바뀐 기록 */
export interface PullView {
  seq: number;
  changes: RecordChange[];
  /** 한 번에 다 못 보냈으면 true. seq부터 다시 묻는다 */
  more: boolean;
}

/** /api/sync/live 웹소켓으로 오는 알림: 서버 번호가 바뀌었다 */
export interface LiveMessage {
  seq: number;
}

/** 한 번에 보내는 변경 수와 기록 하나의 크기 한도 */
export const PUSH_LIMIT = 500;
export const RECORD_MAX_BYTES = 256 * 1024;
export const PULL_LIMIT = 2000;
