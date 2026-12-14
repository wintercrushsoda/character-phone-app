import type { Timestamp } from "@core/types";

const WEEKDAYS = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
const DAY = 24 * 60 * 60 * 1000;

/** 그 날 0시 (기기 시간대 기준) */
export function startOfDay(t: Timestamp): Timestamp {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** "21:04" */
export function formatClock(t: Timestamp): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "12월 11일 목요일" */
export function formatLongDate(t: Timestamp): string {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${weekday(t)}`;
}

/** "2026년 5월 12일" */
export function formatFullDate(t: Timestamp): string {
  const d = new Date(t);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** "12월 2일" */
export function formatShortDate(t: Timestamp): string {
  const d = new Date(t);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

/** "목요일" */
export function weekday(t: Timestamp): string {
  return WEEKDAYS[new Date(t).getDay()] ?? "";
}

/** 몇 번째 날인지. 시작한 날이 D+1 */
export function daysTogether(since: Timestamp, now: Timestamp): number {
  return Math.max(1, Math.round((startOfDay(now) - startOfDay(since)) / DAY) + 1);
}

/** 알림 카드의 "3분 전", "어제" 같은 시간 */
export function formatAgo(t: Timestamp, now: Timestamp): string {
  const min = Math.floor((now - t) / 60000);
  if (min < 1) return "지금";
  if (min < 60) return `${min}분 전`;
  const days = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  if (days === 0) return `${Math.floor(min / 60)}시간 전`;
  if (days === 1) return "어제";
  return `${days}일 전`;
}

/** 마지막 글자에 받침이 있는지. 한글이 아니면 받침 없음으로 친다 */
function hasFinal(name: string): boolean {
  const last = name.charCodeAt(name.length - 1);
  return last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0;
}

/** 받침이 있으면 "과", 없으면 "와"를 붙인다. "캐릭터와", "이름과" */
export function withAnd(name: string): string {
  return name + (hasFinal(name) ? "과" : "와");
}

/** 받침에 맞춰 을/를. "캐릭터를", "이름을" */
export function withObject(name: string): string {
  return name + (hasFinal(name) ? "을" : "를");
}

/** 받침에 맞춰 이/가. "캐릭터가", "이름이" */
export function withSubject(name: string): string {
  return name + (hasFinal(name) ? "이" : "가");
}

/** 받침에 맞춰 은/는. "나는", "유진은" */
export function withTopic(name: string): string {
  return name + (hasFinal(name) ? "은" : "는");
}
