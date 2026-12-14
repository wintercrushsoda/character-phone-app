import { describe, expect, it } from "vitest";
import { AWAY_LOCK_MS, IDLE_LOCK_MS, shouldAutoLock } from "./autoLock";

describe("자동 잠금", () => {
  it("보고 있을 때는 오래 안 만져야 잠근다", () => {
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: null }, IDLE_LOCK_MS - 1)).toBe(false);
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: null }, IDLE_LOCK_MS)).toBe(true);
  });
  it("다른 앱에 갔다 오면 떠난 시간으로 판단한다", () => {
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: 10 }, 10 + AWAY_LOCK_MS - 1)).toBe(false);
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: 10 }, 10 + AWAY_LOCK_MS)).toBe(true);
  });
  it("폰 설정에서 고른 시간을 쓰고, 안 함이면 안 만져도 잠그지 않는다", () => {
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: null }, 60_000, 60_000)).toBe(true);
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: null }, 10 * IDLE_LOCK_MS, null)).toBe(false);
    expect(shouldAutoLock({ lastActive: 0, hiddenAt: 0 }, AWAY_LOCK_MS, null)).toBe(true);
  });
});
