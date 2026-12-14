import { describe, expect, it } from "vitest";
import {
  canSendInitiative,
  DEFAULT_LIMIT_CHOICE,
  DEFAULT_LIMITS,
  limitsOf,
  PER_PAIR_STEPS,
  parseLimitChoice,
  stepLimit,
  TOTAL_STEPS,
} from "./budget";

describe("canSendInitiative", () => {
  it("두 한도 모두 남아 있으면 보낸다", () => {
    expect(canSendInitiative({ pairToday: 0, accountToday: 0 }, DEFAULT_LIMITS)).toEqual({
      allowed: true,
    });
  });

  it("페어 한도에 닿으면 멈춘다", () => {
    expect(canSendInitiative({ pairToday: 20, accountToday: 20 }, DEFAULT_LIMITS)).toEqual({
      allowed: false,
      reason: "pair-limit",
    });
  });

  it("다른 페어가 계정 한도를 다 쓰면 이 페어도 멈춘다", () => {
    expect(canSendInitiative({ pairToday: 0, accountToday: 100 }, DEFAULT_LIMITS)).toEqual({
      allowed: false,
      reason: "account-limit",
    });
  });

  it("둘 다 넘으면 계정 한도를 이유로 알린다", () => {
    expect(canSendInitiative({ pairToday: 50, accountToday: 100 }, DEFAULT_LIMITS)).toEqual({
      allowed: false,
      reason: "account-limit",
    });
  });

  it("한도를 끄면(null) 막지 않는다", () => {
    const off = { perPairPerDay: null, perAccountPerDay: null };
    expect(canSendInitiative({ pairToday: 999, accountToday: 999 }, off)).toEqual({
      allowed: true,
    });
  });
});

describe("하루 한도 고르기 (I-07)", () => {
  it("끄면 둘 다 없음, 켜면 고른 숫자", () => {
    expect(limitsOf({ on: false, perPair: 20, total: 100 })).toEqual({
      perPairPerDay: null,
      perAccountPerDay: null,
    });
    expect(limitsOf(DEFAULT_LIMIT_CHOICE)).toEqual(DEFAULT_LIMITS);
  });
  it("−/+ 는 칸 안에서만, 목록에 없는 값은 가까운 칸으로", () => {
    expect(stepLimit(PER_PAIR_STEPS, 20, 1)).toBe(30);
    expect(stepLimit(PER_PAIR_STEPS, 50, 1)).toBe(50);
    expect(stepLimit(PER_PAIR_STEPS, 5, -1)).toBe(5);
    expect(stepLimit(TOTAL_STEPS, 120, 1)).toBe(150);
    expect(stepLimit(TOTAL_STEPS, 120, -1)).toBe(100);
  });
  it("틀린 모양은 기본값", () => {
    expect(parseLimitChoice({ on: false, perPair: 30, total: "x" })).toEqual({
      on: false,
      perPair: 30,
      total: 100,
    });
    expect(parseLimitChoice(null)).toEqual(DEFAULT_LIMIT_CHOICE);
  });
});
