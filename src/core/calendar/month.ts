import type { Timestamp } from "@core/types";

/**
 * 달력 한 달 계산. 메신저 "날짜로 가기"(C-13)와 달력 앱(X-04)이 같이 쓴다.
 * 주는 월요일부터 시작한다 (시안 F7·X3).
 */

export interface MonthCell {
  /** 그날 0시 (기기 시간대) */
  at: Timestamp;
  /** 날짜 숫자 1~31 */
  day: number;
  /** 0 = 월요일 … 6 = 일요일 */
  col: number;
}

export interface Month {
  year: number;
  /** 1~12 */
  month: number;
  /** 첫 줄 앞에 비워 둘 칸 수 */
  lead: number;
  days: MonthCell[];
}

/** t가 든 달 */
export function monthOf(t: Timestamp): Month {
  const d = new Date(t);
  return makeMonth(d.getFullYear(), d.getMonth() + 1);
}

/** 그 달의 날짜 칸 */
export function makeMonth(year: number, month: number): Month {
  const count = new Date(year, month, 0).getDate();
  const days: MonthCell[] = [];
  for (let day = 1; day <= count; day++) {
    const at = new Date(year, month - 1, day).getTime();
    days.push({ at, day, col: (new Date(at).getDay() + 6) % 7 });
  }
  return { year, month, lead: days[0]?.col ?? 0, days };
}

/** 앞뒤 달로 옮기기 (by = -1 지난달, 1 다음 달) */
export function shiftMonth(m: Pick<Month, "year" | "month">, by: number): Month {
  const d = new Date(m.year, m.month - 1 + by, 1);
  return makeMonth(d.getFullYear(), d.getMonth() + 1);
}

/** 날마다 몇 개인지. 키 = 그날 0시 */
export function countByDay(times: Iterable<Timestamp>): Map<Timestamp, number> {
  const out = new Map<Timestamp, number>();
  for (const t of times) {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    const key = d.getTime();
    out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
}
