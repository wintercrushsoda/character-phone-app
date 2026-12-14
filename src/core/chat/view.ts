import { formatAgo, formatClock, formatLongDate, formatShortDate, startOfDay } from "@core/summary";
import type {
  AccountData,
  Message,
  MessageId,
  PairId,
  Phone,
  Room,
  RoomId,
  Timestamp,
} from "@core/types";
import { messagesOf, roomsOf } from "./ops";

/** 친구 목록 한 줄 (C-01). 친구 = 이 폰에 담긴 페어의 캐릭터 */
export interface FriendRow {
  pairId: PairId;
  name: string;
  initial: string;
  /** 캐릭터 프로필 사진 번호. 없으면 null */
  photo: string | null;
  /** 가장 최근 메시지. 대화가 없으면 null */
  last: Message | null;
  /** "3분 전" 같은 시간. 대화가 없으면 빈 글자 */
  when: string;
  unread: number;
  roomCount: number;
  /** 누르면 열 대화방 (가장 최근 방) */
  roomId: RoomId | null;
}

export function listFriends(data: AccountData, phone: Phone, now: Timestamp): FriendRow[] {
  return phone.pairIds.flatMap((pairId) => {
    const pair = data.pairs.find((p) => p.id === pairId);
    if (!pair) return [];
    const character = data.characters.find((c) => c.id === pair.characterId);
    const name = character?.name ?? "";
    const rooms = roomsOf(data, pairId);
    const all = rooms.flatMap((r) => messagesOf(data, r.id));
    const last = all.reduce<Message | null>((a, m) => (!a || m.sentAt > a.sentAt ? m : a), null);
    return [
      {
        pairId,
        name,
        initial: name.slice(0, 1),
        photo: character?.photoId ?? null,
        last,
        when: last ? formatAgo(last.sentAt, now) : "",
        unread: all.filter((m) => m.unread && m.sender === "character").length,
        roomCount: rooms.length,
        roomId: rooms[0]?.id ?? null,
      },
    ];
  });
}

/** 대화방 목록 한 줄 (C-02) */
export interface RoomRow {
  room: Room;
  last: Message | null;
  /** 오늘이면 "21:04", 아니면 "12월 2일" */
  when: string;
  unread: number;
}

export function listRooms(data: AccountData, pairId: PairId, now: Timestamp): RoomRow[] {
  return roomsOf(data, pairId).map((room) => {
    const ms = messagesOf(data, room.id);
    const last = ms[ms.length - 1] ?? null;
    const at = last?.sentAt ?? room.updatedAt;
    return {
      room,
      last,
      when: startOfDay(at) === startOfDay(now) ? formatClock(at) : formatShortDate(at),
      unread: ms.filter((m) => m.unread && m.sender === "character").length,
    };
  });
}

/** 대화방 화면의 한 줄: 날짜 구분선이거나 말풍선 (C-03) */
export type ChatRow =
  | { kind: "day"; key: string; label: string; at: Timestamp }
  | {
      kind: "message";
      key: string;
      message: Message;
      mine: boolean;
      /** 같은 사람이 연달아 보낸 묶음의 첫째 (사진·이름을 한 번만, 시안 E2) */
      first: boolean;
      /** 묶음의 마지막 (아래 모서리를 둥글게) */
      last: boolean;
      /** 보낸 시각. 같은 분에 연달아 보낸 말은 마지막에만 붙인다 */
      time: string;
    };

/** 한 묶음: 같은 사람이 같은 날 연달아 보낸 말 */
const sameGroup = (a: Message | undefined, b: Message) =>
  !!a && a.sender === b.sender && startOfDay(a.sentAt) === startOfDay(b.sentAt);
/** 시각을 한 번만 붙이는 범위: 같은 묶음 안에서 같은 분 */
const sameMinute = (a: Message, b: Message) =>
  sameGroup(a, b) && Math.floor(a.sentAt / 60000) === Math.floor(b.sentAt / 60000);

export function chatRows(messages: readonly Message[]): ChatRow[] {
  const rows: ChatRow[] = [];
  let day = -1;
  messages.forEach((m, i) => {
    const d = startOfDay(m.sentAt);
    if (d !== day) {
      day = d;
      rows.push({ kind: "day", key: `day-${d}`, label: formatLongDate(m.sentAt), at: m.sentAt });
    }
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const first = !sameGroup(prev, m);
    const last = !next || !sameGroup(m, next);
    rows.push({
      kind: "message",
      key: m.id,
      message: m,
      mine: m.sender === "me",
      first,
      last,
      time: !next || !sameMinute(m, next) ? formatClock(m.sentAt) : "",
    });
  });
  return rows;
}

/** 마지막 답장 (내 마지막 메시지 뒤에 온 캐릭터 메시지들). "답장 다시 받기"가 이것을 지우고 다시 받는다 (C-09) */
export function lastReplyIds(messages: readonly Message[]): MessageId[] {
  const out: MessageId[] = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.sender !== "character") break;
    out.push(m.id);
  }
  return out.reverse();
}

/** 캐릭터 답장을 빈 줄마다 말풍선 하나로 나눈다 (C-04) */
export function splitReply(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}
