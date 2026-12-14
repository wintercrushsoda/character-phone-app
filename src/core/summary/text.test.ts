import { describe, expect, it } from "vitest";
import {
  daysTogether,
  formatAgo,
  formatClock,
  formatFullDate,
  formatLongDate,
  withAnd,
  withObject,
  withTopic,
} from "./text";

const at = (y: number, mo: number, d: number, h = 0, mi = 0) =>
  new Date(y, mo - 1, d, h, mi).getTime();

describe("날짜·시간 글자", () => {
  it("시계와 긴 날짜", () => {
    expect(formatClock(at(2026, 12, 11, 9, 4))).toBe("09:04");
    expect(formatLongDate(at(2026, 12, 11))).toBe("12월 11일 금요일");
    expect(formatFullDate(at(2026, 5, 12, 15))).toBe("2026년 5월 12일");
  });

  it("함께한 날은 첫날이 D+1", () => {
    expect(daysTogether(at(2026, 12, 11, 23), at(2026, 12, 11, 1))).toBe(1);
    expect(daysTogether(at(2026, 12, 1, 23), at(2026, 12, 11, 1))).toBe(11);
  });

  it("몇 분 전 · 몇 시간 전 · 어제 · 며칠 전", () => {
    const now = at(2026, 12, 11, 21, 4);
    expect(formatAgo(now - 20_000, now)).toBe("지금");
    expect(formatAgo(now - 3 * 60_000, now)).toBe("3분 전");
    expect(formatAgo(at(2026, 12, 11, 18, 0), now)).toBe("3시간 전");
    expect(formatAgo(at(2026, 12, 10, 23, 50), now)).toBe("어제");
    expect(formatAgo(at(2026, 12, 9, 12, 0), now)).toBe("2일 전");
  });

  it("받침에 맞춰 와/과", () => {
    expect(withAnd("서하")).toBe("서하와");
    expect(withAnd("도윤")).toBe("도윤과");
    expect(withAnd("Mia")).toBe("Mia와");
    expect(withObject("서하")).toBe("서하를");
    expect(withObject("도윤")).toBe("도윤을");
    expect(withTopic("나")).toBe("나는");
    expect(withTopic("유진")).toBe("유진은");
  });
});
