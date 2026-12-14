import type { MessageId, PairId, RoomId, Timestamp } from "./ids";

/** 누가 보낸 메시지인가. system은 화면에 보이지 않는 상황 안내. */
export type Sender = "me" | "character" | "system";

export interface Room {
  id: RoomId;
  pairId: PairId;
  /** 비어 있으면 기본 대화방 */
  title: string;
  updatedAt: Timestamp;
}

export interface Message {
  id: MessageId;
  roomId: RoomId;
  sender: Sender;
  text: string;
  /** 첨부 사진 저장 번호들 */
  photoIds: string[];
  sentAt: Timestamp;
  /** 내가 아직 읽지 않은 캐릭터 메시지 */
  unread: boolean;
  /** 지운 메시지. 다른 기기에도 지운 사실을 알리기 위해 바로 없애지 않는다. */
  deleted: boolean;
  /** 캐릭터가 먼저 보낸 톡의 첫 말풍선 (I-04). 하루 횟수 세기와 "답 없는 먼저 톡" 세기에 쓴다 */
  initiative?: boolean;
}
