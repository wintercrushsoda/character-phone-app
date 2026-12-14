import type { AccountData, Message, Phone, RoomId, Timestamp } from "@core/types";
import { countByDay } from "./month";

/**
 * 달력 앱 (X-04): 이 폰에서 날마다 주고받은 메시지 수.
 * 이 폰에 담긴 페어의 대화방만 센다. 지운 메시지·상황 안내는 빼고 센다 (홈 위젯 "오늘 나눈 말"과 같은 규칙).
 */

const visible = (m: Message) => !m.deleted && m.sender !== "system";

export interface PhoneTalk {
  /** 그날 0시 → 메시지 수 */
  byDay: Map<Timestamp, number>;
  /** 이 폰 대화방들의 메시지 (보이는 것만) */
  messages: Message[];
  /** 가장 오래된 메시지 시각. 없으면 null */
  first: Timestamp | null;
}

export function phoneTalk(data: AccountData, phone: Phone): PhoneTalk {
  const pairIds = new Set(phone.pairIds);
  const rooms = new Set(data.rooms.filter((r) => pairIds.has(r.pairId)).map((r) => r.id));
  const messages = data.messages.filter((m) => rooms.has(m.roomId) && visible(m));
  const byDay = countByDay(messages.map((m) => m.sentAt));
  const first = messages.reduce<Timestamp | null>(
    (a, m) => (a === null || m.sentAt < a ? m.sentAt : a),
    null,
  );
  return { byDay, messages, first };
}

export interface DayRoom {
  roomId: RoomId;
  /** 화면에 보일 이름. 폰에 페어가 여럿이면 "캐릭터 · 대화방" */
  name: string;
  count: number;
}

/** 그날 대화방별 메시지 수. 많은 방이 위로 */
export function dayRooms(
  data: AccountData,
  phone: Phone,
  talk: PhoneTalk,
  day: Timestamp,
  roomName: (title: string) => string,
): DayRoom[] {
  const end = new Date(day);
  end.setDate(end.getDate() + 1);
  const counts = new Map<RoomId, number>();
  for (const m of talk.messages) {
    if (m.sentAt >= day && m.sentAt < end.getTime()) {
      counts.set(m.roomId, (counts.get(m.roomId) ?? 0) + 1);
    }
  }
  const many = phone.pairIds.length > 1;
  return [...counts]
    .map(([roomId, count]) => {
      const room = data.rooms.find((r) => r.id === roomId);
      const pair = data.pairs.find((p) => p.id === room?.pairId);
      const who = data.characters.find((c) => c.id === pair?.characterId)?.name ?? "";
      const title = roomName(room?.title ?? "");
      return { roomId, name: many && who ? `${who} · ${title}` : title, count };
    })
    .sort((a, b) => b.count - a.count);
}
