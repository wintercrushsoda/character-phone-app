import type { PairId, SpendLimit, UsageDay } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  addUsage,
  costOf,
  dayOf,
  parseSpendLimit,
  pruneUsage,
  putUsageDay,
  readClaudeUsage,
  readGeminiUsage,
  spendPreview,
  spendState,
  tokenLabel,
  turnCost,
  usageReport,
  usdLabel,
  wonLabel,
  ZERO_TOKENS,
} from "./index";

const KST = 540;
/** 2026-12-14 12:00 한국 */
const NOON = Date.UTC(2026, 11, 14, 3, 0);
const P1 = "p1" as PairId;

const ev = (over: Partial<Parameters<typeof addUsage>[1]> = {}) => ({
  at: NOON,
  offsetMin: KST,
  pairId: P1,
  kind: "reply" as const,
  provider: "claude",
  model: "claude-opus-5-5",
  tokens: { ...ZERO_TOKENS, input: 1_000_000 },
  ...over,
});

describe("가격", () => {
  it("Opus 5.5: 입력 $4 · 1시간 캐시 적기 2배 · 캐시 읽기 $0.20 · 답 $20", () => {
    expect(costOf("claude-opus-5-5", { ...ZERO_TOKENS, input: 1_000_000 })).toBeCloseTo(4);
    expect(costOf("claude-opus-5-5", { ...ZERO_TOKENS, cacheWrite1h: 1_000_000 })).toBeCloseTo(8);
    expect(costOf("claude-opus-5-5", { ...ZERO_TOKENS, cacheWrite: 1_000_000 })).toBeCloseTo(5);
    expect(costOf("claude-opus-5-5", { ...ZERO_TOKENS, cacheRead: 1_000_000 })).toBeCloseTo(0.2);
    expect(costOf("claude-opus-5-5", { ...ZERO_TOKENS, output: 1_000_000 })).toBeCloseTo(20);
  });
  it("Haiku 5.5는 10만 토큰이 넘으면 비싼 값", () => {
    expect(costOf("claude-haiku-5-5", { ...ZERO_TOKENS, input: 100_000 })).toBeCloseTo(0.01);
    expect(costOf("claude-haiku-5-5", { ...ZERO_TOKENS, input: 200_000 })).toBeCloseTo(0.1);
  });
  it("모르는 모델은 null", () => {
    expect(costOf("gemini-3-pro", { ...ZERO_TOKENS, input: 10 })).toBeNull();
  });
});

describe("AI 답에서 사용량 읽기", () => {
  it("Claude: 캐시 적기를 5분·1시간으로 나눈다", () => {
    expect(
      readClaudeUsage({
        input_tokens: 10,
        cache_creation_input_tokens: 300,
        cache_read_input_tokens: 5000,
        output_tokens: 120,
        cache_creation: { ephemeral_5m_input_tokens: 100, ephemeral_1h_input_tokens: 200 },
      }),
    ).toEqual({ input: 10, cacheWrite: 100, cacheWrite1h: 200, cacheRead: 5000, output: 120 });
    expect(readClaudeUsage(null)).toBeNull();
  });
  it("Gemini: 캐시 읽은 양을 입력에서 빼고, 생각한 양을 답에 더한다", () => {
    expect(
      readGeminiUsage({
        promptTokenCount: 1000,
        cachedContentTokenCount: 400,
        candidatesTokenCount: 50,
        thoughtsTokenCount: 70,
      }),
    ).toEqual({ input: 600, cacheWrite: 0, cacheWrite1h: 0, cacheRead: 400, output: 120 });
  });
});

describe("하루 묶음에 더하기", () => {
  it("이 사람 시간대로 날짜를 나눈다", () => {
    // 한국 2026-12-15 00:30 = UTC 12-14 15:30
    expect(dayOf(Date.UTC(2026, 11, 14, 15, 30), KST)).toBe("2026-12-15");
  });
  it("같은 종류·모델이면 한 줄에 더하고, 가격 모르는 것은 따로 센다", () => {
    let days: UsageDay[] = [];
    days = putUsageDay(days, addUsage(days, ev()));
    days = putUsageDay(days, addUsage(days, ev()));
    days = putUsageDay(days, addUsage(days, ev({ provider: "gemini", model: "gemini-x" })));
    expect(days).toHaveLength(1);
    const rows = days[0]?.rows ?? [];
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ calls: 2, input: 2_000_000, unpriced: 0 });
    expect(rows[0]?.dollars).toBeCloseTo(8);
    expect(rows[1]).toMatchObject({ calls: 1, dollars: 0, unpriced: 1 });
  });
  it("400일보다 오래된 묶음은 버린다", () => {
    const old = addUsage([], ev({ at: NOON - 500 * 86_400_000 }));
    expect(pruneUsage([old, addUsage([], ev())], NOON)).toHaveLength(1);
  });
});

describe("사용량 화면 값", () => {
  it("오늘 · 이번 달 · 페어별 · 종류별", () => {
    let days: UsageDay[] = [];
    const add = (e: ReturnType<typeof ev>) => {
      days = putUsageDay(days, addUsage(days, e));
    };
    add(ev());
    add(ev({ at: NOON - 3 * 86_400_000, kind: "firstTalk" }));
    add(ev({ pairId: null, kind: "import" }));
    add(ev({ at: NOON - 40 * 86_400_000 })); // 지난달
    const r = usageReport(days, NOON, KST);
    expect(r.today.dollars).toBeCloseTo(8);
    expect(r.month.dollars).toBeCloseTo(12);
    expect(r.byPair.map((p) => p.pairId)).toEqual([P1, null]);
    expect(r.byKind.map((k) => k.kind)).toEqual(["reply", "firstTalk", "import"]);
  });
});

describe("비용 한도", () => {
  const limit: SpendLimit = {
    on: true,
    period: "day",
    unit: "usd",
    dollars: 10,
    tokens: 0,
    atLimit: "stop",
    updatedAt: 0,
  };
  const spent = (n: number) => addUsage([], ev({ tokens: { ...ZERO_TOKENS, input: n * 250_000 } }));
  it("80%부터 거의 다 씀, 100%면 다 씀, 멈추기면 막는다", () => {
    expect(spendState([spent(5)], limit, NOON, KST).level).toBe("ok");
    expect(spendState([spent(8)], limit, NOON, KST).level).toBe("near");
    expect(spendState([spent(10)], limit, NOON, KST)).toMatchObject({
      level: "over",
      blocks: true,
    });
    expect(spendState([spent(10)], { ...limit, atLimit: "warn" }, NOON, KST).blocks).toBe(false);
  });
  it("꺼져 있거나 없으면 off", () => {
    expect(spendState([spent(99)], null, NOON, KST).level).toBe("off");
    expect(spendState([spent(99)], { ...limit, on: false }, NOON, KST).level).toBe("off");
  });
  it("한 달 기준은 이번 달 것만 더한다", () => {
    const month = { ...limit, period: "month" as const };
    const lastMonth = addUsage([], ev({ at: NOON - 40 * 86_400_000 }));
    expect(spendState([lastMonth, spent(4)], month, NOON, KST).spent).toBeCloseTo(4);
  });
  it("토큰으로 세는 한도 (Gemini)", () => {
    const tok = { ...limit, unit: "tokens" as const, tokens: 2_000_000 };
    expect(spendState([spent(4)], tok, NOON, KST).level).toBe("ok");
    expect(spendState([spent(4)], { ...tok, tokens: 1_000_000 }, NOON, KST).level).toBe("over");
  });
  it("예상 비용을 지금 사용량 대비 %로 (가져오기 확인 화면)", () => {
    const month = { ...limit, period: "month" as const, dollars: 25 };
    expect(spendPreview([spent(8)], month, NOON, KST, { dollars: 2 })).toMatchObject({
      growthPct: 25,
      limitPct: { before: 32, after: 40 },
      overAfter: false,
    });
    expect(spendPreview([spent(24)], month, NOON, KST, { dollars: 2 }).overAfter).toBe(true);
    // 한도가 꺼져 있으면 이번 달 사용량 대비만, 아직 쓴 게 없으면 %도 없다
    expect(spendPreview([spent(8)], null, NOON, KST, { dollars: 2 })).toMatchObject({
      growthPct: 25,
      limitPct: null,
    });
    expect(spendPreview([], null, NOON, KST, { dollars: 2 }).growthPct).toBeNull();
  });
  it("아주 작은 금액은 '미만'으로", () => {
    expect(usdLabel(0.0004)).toBe("$0.001 미만");
    expect(wonLabel(0.0004)).toBe("10원 미만");
  });
  it("틀린 모양은 null", () => {
    expect(parseSpendLimit({ dollars: -1 })).toBeNull();
    expect(parseSpendLimit({ on: true, dollars: 5, period: "x" })).toMatchObject({
      period: "month",
      atLimit: "warn",
    });
  });
});

describe("답장 한 번 값 어림", () => {
  it("캐시에서 읽으면 훨씬 싸다", () => {
    const s = { fixed: 6000, history: 3000, fresh: 100, output: 600 };
    const miss = turnCost("claude-opus-5-5", s, {
      fixedHit: false,
      historyHit: false,
      ttl1h: false,
    });
    const hit = turnCost("claude-opus-5-5", s, { fixedHit: true, historyHit: true, ttl1h: true });
    expect(miss).not.toBeNull();
    expect((hit ?? 1) * 3).toBeLessThan(miss ?? 0);
  });
});

describe("화면 글자", () => {
  it("달러 · 원 · 토큰", () => {
    expect(usdLabel(3.2)).toBe("$3.20");
    expect(usdLabel(0.008)).toBe("$0.008");
    expect(wonLabel(3.2)).toBe("약 4,640원");
    expect(tokenLabel(1_240_000)).toBe("124만 토큰");
    expect(tokenLabel(9_800)).toBe("9,800 토큰");
  });
});
