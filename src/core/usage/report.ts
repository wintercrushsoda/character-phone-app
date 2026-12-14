import type { PairId, SpendLimit, UsageDay, UsageKind } from "@core/types";
import { dayOf } from "./record";

/** 합계 한 칸 */
export interface UsageTotal {
  dollars: number;
  calls: number;
  /** 가격을 몰라 비용에 넣지 못한 횟수 (Gemini 등) */
  unpriced: number;
  inputTokens: number;
  outputTokens: number;
  /** 답장 횟수 (턴) */
  turns: number;
}

const EMPTY: UsageTotal = {
  dollars: 0,
  calls: 0,
  unpriced: 0,
  inputTokens: 0,
  outputTokens: 0,
  turns: 0,
};

function total(days: readonly UsageDay[], keepRow = (_k: UsageKind) => true): UsageTotal {
  const t = { ...EMPTY };
  for (const d of days)
    for (const r of d.rows) {
      if (!keepRow(r.kind)) continue;
      t.dollars += r.dollars;
      t.calls += r.calls;
      t.unpriced += r.unpriced;
      t.inputTokens += r.input + r.cacheWrite + r.cacheWrite1h + r.cacheRead;
      t.outputTokens += r.output;
      if (r.kind === "reply") t.turns += r.calls;
    }
  return t;
}

/** 사용량 화면에 보여 줄 값: 오늘 · 이번 달 · 이번 달 페어별 · 이번 달 종류별 */
export interface UsageReport {
  today: UsageTotal;
  month: UsageTotal;
  byPair: { pairId: PairId | null; total: UsageTotal }[];
  byKind: { kind: UsageKind; total: UsageTotal }[];
  /** 이번 달에 쓴 모델 이름 (많이 쓴 순) */
  models: string[];
}

const KINDS: UsageKind[] = ["reply", "firstTalk", "memo", "recap", "import"];

export function usageReport(
  days: readonly UsageDay[],
  now: number,
  offsetMin: number,
): UsageReport {
  const today = dayOf(now, offsetMin);
  const month = today.slice(0, 7);
  const inMonth = days.filter((d) => d.day.startsWith(month));
  const pairs = [...new Set(inMonth.map((d) => d.pairId))];
  return {
    today: total(days.filter((d) => d.day === today)),
    month: total(inMonth),
    byPair: pairs
      .map((pairId) => ({ pairId, total: total(inMonth.filter((d) => d.pairId === pairId)) }))
      .sort((a, b) => b.total.dollars - a.total.dollars),
    byKind: KINDS.map((kind) => ({ kind, total: total(inMonth, (k) => k === kind) })).filter(
      (k) => k.total.calls > 0,
    ),
    models: modelsOf(inMonth),
  };
}

function modelsOf(days: readonly UsageDay[]): string[] {
  const calls = new Map<string, number>();
  for (const d of days)
    for (const r of d.rows) calls.set(r.model, (calls.get(r.model) ?? 0) + r.calls);
  return [...calls].sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

/** 한도 상태: ok 여유 · near 80% 넘음 · over 다 씀 */
export type SpendLevel = "off" | "ok" | "near" | "over";

export interface SpendState {
  level: SpendLevel;
  /** 이번 기간(오늘 또는 이번 달)에 쓴 돈 (unit이 tokens면 토큰 수) */
  spent: number;
  limit: number;
  /** 0~1 넘을 수도 있음 */
  ratio: number;
  /** 닿았을 때 멈추는가 */
  blocks: boolean;
}

/** 이만큼 쓰면 "거의 다 썼어요" 알림 */
export const NEAR_RATIO = 0.8;

export function spendState(
  days: readonly UsageDay[],
  limit: SpendLimit | null | undefined,
  now: number,
  offsetMin: number,
): SpendState {
  const cap = limit?.unit === "tokens" ? limit.tokens : limit?.dollars;
  if (!limit?.on || !cap || !(cap > 0))
    return { level: "off", spent: 0, limit: 0, ratio: 0, blocks: false };
  const today = dayOf(now, offsetMin);
  const inPeriod =
    limit.period === "day"
      ? days.filter((d) => d.day === today)
      : days.filter((d) => d.day.startsWith(today.slice(0, 7)));
  const t = total(inPeriod);
  const spent = limit.unit === "tokens" ? t.inputTokens + t.outputTokens : t.dollars;
  const ratio = spent / cap;
  const level: SpendLevel = ratio >= 1 ? "over" : ratio >= NEAR_RATIO ? "near" : "ok";
  return {
    level,
    spent,
    limit: cap,
    ratio,
    blocks: level === "over" && limit.atLimit === "stop",
  };
}

/** 저장해 둔 한도를 되살린다. 모양이 틀리면 null */
export function parseSpendLimit(v: unknown): SpendLimit | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const pos = (v: unknown, max: number) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0;
  const dollars = pos(o.dollars, 100_000);
  const tokens = pos(o.tokens, 1e10);
  if (!dollars && !tokens) return null;
  return {
    on: o.on === true,
    period: o.period === "day" ? "day" : "month",
    unit: o.unit === "tokens" ? "tokens" : "usd",
    dollars,
    tokens,
    atLimit: o.atLimit === "stop" ? "stop" : "warn",
    updatedAt: typeof o.updatedAt === "number" ? o.updatedAt : 0,
  };
}

/** 새로 쓸 일 하나가 지금 사용량을 얼마나 늘리나. 화면은 퍼센트로 보여 준다 */
export interface SpendPreview {
  /** 이번 달(또는 한도 기준 기간) 지금까지 쓴 양. 한도 단위(달러·토큰)를 따른다 */
  spent: number;
  /** 더한 뒤 */
  after: number;
  /** 지금 사용량 대비 몇 % 늘어나나 (18 = +18%). 아직 쓴 게 없으면 null */
  growthPct: number | null;
  /** 한도가 켜져 있으면 한도 대비 지금 % → 더한 뒤 % (32 → 41). 꺼져 있으면 null */
  limitPct: { before: number; after: number } | null;
  /** 더하면 한도를 넘나 */
  overAfter: boolean;
}

/**
 * 예상 비용을 "지금 사용량에서 몇 % 늘어나나"로 바꾼다 (가져오기 확인 화면 등).
 * extra는 달러. 한도 단위가 토큰이면 extraTokens도 넘긴다. 기간은 한도 기준(꺼져 있으면 이번 달).
 */
export function spendPreview(
  days: readonly UsageDay[],
  limit: SpendLimit | null | undefined,
  now: number,
  offsetMin: number,
  extra: { dollars: number; tokens?: number },
): SpendPreview {
  const today = dayOf(now, offsetMin);
  const daily = limit?.on && limit.period === "day";
  const t = total(
    days.filter((d) => (daily ? d.day === today : d.day.startsWith(today.slice(0, 7)))),
  );
  const tokens = limit?.on && limit.unit === "tokens";
  const spent = tokens ? t.inputTokens + t.outputTokens : t.dollars;
  const add = tokens ? (extra.tokens ?? 0) : extra.dollars;
  const after = spent + add;
  const cap = !limit?.on ? 0 : tokens ? limit.tokens : limit.dollars;
  const pct = (v: number) => Math.round(v * 100);
  return {
    spent,
    after,
    growthPct: spent > 0 ? pct(add / spent) : null,
    limitPct: cap > 0 ? { before: pct(spent / cap), after: pct(after / cap) } : null,
    overAfter: cap > 0 && after >= cap,
  };
}
