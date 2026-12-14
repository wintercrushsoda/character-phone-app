import { describe, expect, it } from "vitest";
import {
  formatStopwatch,
  formatTimer,
  handAngles,
  STOPWATCH_START,
  stopwatchTime,
  timerLeft,
  timerStart,
} from "./clock";

describe("시계", () => {
  it("3시 30분이면 시침은 3과 4 사이", () => {
    const a = handAngles(new Date(2026, 11, 12, 15, 30, 0).getTime());
    expect(a.hour).toBe(105);
    expect(a.minute).toBe(180);
  });
  it("스톱워치는 시작 시각으로 잰다", () => {
    const w = { ...STOPWATCH_START, base: 1500, since: 10_000 };
    expect(stopwatchTime(w, 12_000)).toBe(3500);
    expect(formatStopwatch(187_420)).toBe("03:07.42");
  });
  it("타이머 남은 초는 올림, 0 밑으로 안 간다", () => {
    const t = { ...timerStart(3), endsAt: 100_000 };
    expect(timerLeft(t, 99_800)).toBe(1);
    expect(timerLeft(t, 200_000)).toBe(0);
    expect(formatTimer(timerStart(3).left)).toBe("03:00");
  });
});
