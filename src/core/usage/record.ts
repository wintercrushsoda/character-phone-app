import type { PairId, TokenCounts, UsageDay, UsageKind, UsageRow } from "@core/types";
import { costOf } from "./price";

/** AI를 한 번 부른 기록 (화면·서버가 AI 답을 받은 뒤 만든다) */
export interface UsageEvent {
  at: number;
  /** 이 사람 시간대 (한국 +540분). 날짜를 나눌 때 쓴다 */
  offsetMin: number;
  pairId: PairId | null;
  kind: UsageKind;
  provider: string;
  model: string;
  tokens: TokenCounts;
}

export const ZERO_TOKENS: TokenCounts = {
  input: 0,
  cacheWrite: 0,
  cacheWrite1h: 0,
  cacheRead: 0,
  output: 0,
};

/** 그 사람 시간대의 날짜 "2026-12-14" */
export function dayOf(at: number, offsetMin: number): string {
  return new Date(at + offsetMin * 60_000).toISOString().slice(0, 10);
}

/** 이 기기의 시간대 (분). 한국이면 +540 */
export function localOffsetMin(at = Date.now()): number {
  return -new Date(at).getTimezoneOffset();
}

/** 기록 이름에 넣는 날짜 칸: 2026-12-14 → 20261214 */
export const dayToken = (day: string) => day.replaceAll("-", "");
/** 기록 이름에 넣는 페어 칸 (페어 없음 = none) */
export const pairToken = (pairId: PairId | null) => pairId ?? "none";

/**
 * 사용 기록 하나를 하루 묶음에 더한다. 바뀐 묶음 하나를 돌려준다 (없으면 새로 만든다).
 * 같은 종류·모델 줄이 있으면 더하고, 없으면 줄을 하나 붙인다.
 */
export function addUsage(days: readonly UsageDay[], e: UsageEvent): UsageDay {
  const day = dayOf(e.at, e.offsetMin);
  const before = days.find((d) => d.day === day && d.pairId === e.pairId);
  const rows = before ? before.rows.map((r) => ({ ...r })) : [];
  const cost = costOf(e.model, e.tokens);
  let row = rows.find((r) => r.kind === e.kind && r.model === e.model && r.provider === e.provider);
  if (!row) {
    row = {
      kind: e.kind,
      provider: e.provider,
      model: e.model,
      calls: 0,
      dollars: 0,
      unpriced: 0,
      ...ZERO_TOKENS,
    } satisfies UsageRow;
    rows.push(row);
  }
  row.calls += 1;
  row.input += e.tokens.input;
  row.cacheWrite += e.tokens.cacheWrite;
  row.cacheWrite1h += e.tokens.cacheWrite1h;
  row.cacheRead += e.tokens.cacheRead;
  row.output += e.tokens.output;
  if (cost === null) row.unpriced += 1;
  else row.dollars += cost;
  return { day, pairId: e.pairId, rows, updatedAt: e.at };
}

/** 하루 묶음 목록에 바뀐 묶음 하나를 넣는다 (같은 날·페어면 바꿔 끼운다) */
export function putUsageDay(days: readonly UsageDay[], next: UsageDay): UsageDay[] {
  const rest = days.filter((d) => !(d.day === next.day && d.pairId === next.pairId));
  return [...rest, next];
}

/** 오래된 사용량은 버린다 (기본 400일). 한 달·하루 합계만 보니 이만큼이면 충분하다 */
export function pruneUsage(days: readonly UsageDay[], now: number, keepDays = 400): UsageDay[] {
  const oldest = dayOf(now - keepDays * 86_400_000, 0);
  return days.filter((d) => d.day >= oldest);
}
