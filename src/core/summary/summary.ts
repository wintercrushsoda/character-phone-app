import { actsOn, plainActs } from "@core/acts";
import type { AccountData, Message, Phone, PhoneId, Timestamp } from "@core/types";
import { daysTogether, formatAgo, startOfDay, withAnd } from "./text";

/** 잠금화면 맨 위 알림 카드 한 장 */
export interface LockNotice {
  name: string;
  /** 이름 첫 글자. 사진이 없을 때 쓰는 그림 대신 */
  initial: string;
  text: string;
  ago: string;
  /** 이 알림 말고 더 쌓여 있는 안 읽은 메시지 수 */
  more: number;
}

/** 폰 하나를 화면에 그릴 때 필요한 값. 폰 관리 화면과 폰 안 화면이 같이 쓴다. */
export interface PhoneSummary {
  phone: Phone;
  pairCount: number;
  /** "캐릭터와 함께한 지". 페어가 없으면 null */
  togetherLabel: string | null;
  /** D+ 숫자 */
  days: number;
  unread: number;
  notice: LockNotice | null;
  /** 오늘 주고받은 메시지 수 */
  todayCount: number;
}

const visible = (m: Message) => !m.deleted && m.sender !== "system";

export function summarizePhone(data: AccountData, phone: Phone, now: Timestamp): PhoneSummary {
  const pairs = phone.pairIds
    .map((id) => data.pairs.find((p) => p.id === id))
    .filter((p) => p !== undefined);
  const pairIds = new Set(pairs.map((p) => p.id));
  const roomToPair = new Map(
    data.rooms.filter((r) => pairIds.has(r.pairId)).map((r) => [r.id, r.pairId]),
  );
  const messages = data.messages.filter((m) => roomToPair.has(m.roomId) && visible(m));

  const unreadList = messages
    .filter((m) => m.unread && m.sender === "character")
    .sort((a, b) => b.sentAt - a.sentAt);
  const latest = unreadList[0];
  let notice: LockNotice | null = null;
  if (latest) {
    const pair = pairs.find((p) => p.id === roomToPair.get(latest.roomId));
    const name = data.characters.find((c) => c.id === pair?.characterId)?.name ?? "";
    notice = {
      name,
      initial: name.slice(0, 1),
      text: plainActs(latest.text, actsOn(pair)),
      ago: formatAgo(latest.sentAt, now),
      more: unreadList.length - 1,
    };
  }

  const first = pairs[0];
  const firstName = first && data.characters.find((c) => c.id === first.characterId)?.name;
  const today = startOfDay(now);

  return {
    phone,
    pairCount: pairs.length,
    togetherLabel: firstName ? `${withAnd(firstName)} 함께한 지` : null,
    days: first ? daysTogether(first.startedAt, now) : 0,
    unread: unreadList.length,
    notice,
    todayCount: messages.filter((m) => m.sentAt >= today && m.sentAt <= now).length,
  };
}

export function findPhone(data: AccountData, id: string): Phone | undefined {
  return data.phones.find((p) => p.id === (id as PhoneId));
}
