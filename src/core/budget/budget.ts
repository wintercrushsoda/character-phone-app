/** 하루 먼저 톡 한도. null이면 그 한도는 끈 상태. */
export interface BudgetLimits {
  perPairPerDay: number | null;
  perAccountPerDay: number | null;
}

/** 오늘 이미 보낸 먼저 톡 횟수 */
export interface BudgetUsage {
  pairToday: number;
  accountToday: number;
}

export type BudgetDecision =
  | { allowed: true }
  | { allowed: false; reason: "pair-limit" | "account-limit" };

export const DEFAULT_LIMITS: BudgetLimits = {
  perPairPerDay: 20,
  perAccountPerDay: 100,
};

/**
 * 먼저 톡을 하나 더 보내도 되는지 판단한다.
 * 계정 전체 한도를 먼저 본다. 둘 다 넘었으면 더 넓은 쪽(계정)을 이유로 알린다.
 */
export function canSendInitiative(usage: BudgetUsage, limits: BudgetLimits): BudgetDecision {
  if (limits.perAccountPerDay !== null && usage.accountToday >= limits.perAccountPerDay) {
    return { allowed: false, reason: "account-limit" };
  }
  if (limits.perPairPerDay !== null && usage.pairToday >= limits.perPairPerDay) {
    return { allowed: false, reason: "pair-limit" };
  }
  return { allowed: true };
}

/** 설정 화면의 하루 한도 (I-07, 시안 F1). 꺼도 고른 숫자는 기억해 둔다 */
export interface LimitChoice {
  /** 한도 지키기 */
  on: boolean;
  perPair: number;
  total: number;
}

export const DEFAULT_LIMIT_CHOICE: LimitChoice = { on: true, perPair: 20, total: 100 };
/** −/+ 로 고르는 칸 */
export const PER_PAIR_STEPS = [5, 10, 20, 30, 50] as const;
export const TOTAL_STEPS = [30, 50, 100, 150, 200] as const;

/** 고른 값 → 판단에 쓰는 한도 (끄면 둘 다 없음) */
export function limitsOf(c: LimitChoice): BudgetLimits {
  return c.on
    ? { perPairPerDay: c.perPair, perAccountPerDay: c.total }
    : { perPairPerDay: null, perAccountPerDay: null };
}

/** −/+ 한 칸. 목록에 없는 값이면 가장 가까운 칸에서 움직인다 */
export function stepLimit(steps: readonly number[], value: number, dir: 1 | -1): number {
  let i = steps.findIndex((s) => s >= value);
  if (i < 0) i = steps.length - 1;
  else if (steps[i] !== value && dir > 0) i--;
  const next = steps[Math.min(steps.length - 1, Math.max(0, i + dir))];
  return next ?? value;
}

/** 저장해 둔 값을 되살린다. 모양이 틀리면 기본값 */
export function parseLimitChoice(v: unknown): LimitChoice {
  if (typeof v !== "object" || v === null) return DEFAULT_LIMIT_CHOICE;
  const o = v as Record<string, unknown>;
  const num = (x: unknown, d: number) =>
    typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 10_000 ? x : d;
  return {
    on: typeof o.on === "boolean" ? o.on : DEFAULT_LIMIT_CHOICE.on,
    perPair: num(o.perPair, DEFAULT_LIMIT_CHOICE.perPair),
    total: num(o.total, DEFAULT_LIMIT_CHOICE.total),
  };
}
