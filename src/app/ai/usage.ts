import { AiError } from "@core/ai";
import type { AccountData, PairId, TokenCounts, UsageKind } from "@core/types";
import { localOffsetMin, spendState, type UsageEvent } from "@core/usage";

/**
 * AI 사용량을 받아 저장하는 곳. 앱이 켜질 때 AccountProvider가 저장 동작(recordUsage)을 끼운다.
 * AI를 부르는 곳은 저장통을 몰라도 reportUsage만 부르면 된다.
 */
let sink: ((e: UsageEvent) => void) | null = null;

export function setUsageSink(fn: ((e: UsageEvent) => void) | null) {
  sink = fn;
}

/** 실제 사용량 하나를 남긴다. 반환값을 onUsage에 그대로 넘기면 된다 */
export function usageReporter(kind: UsageKind, pairId: PairId | null, provider: string) {
  return (model: string, tokens: TokenCounts) => {
    const at = Date.now();
    sink?.({ at, offsetMin: localOffsetMin(at), pairId, kind, provider, model, tokens });
  };
}

let dataSource: (() => AccountData | null) | null = null;

/** 지금 데이터를 읽는 곳 (AccountProvider가 끼운다). 창이 닫힌 채 도는 일이 한도를 볼 때 쓴다 */
export function setBudgetSource(fn: (() => AccountData | null) | null) {
  dataSource = fn;
}

/** assertBudget과 같지만 지금 데이터를 스스로 읽는다 (가져오기처럼 오래 도는 일) */
export function assertBudgetNow() {
  const data = dataSource?.();
  if (data) assertBudget(data);
}

/** 비용 한도를 "멈추기"로 정했고 다 썼으면 AI를 부르지 않는다 (AiError budget) */
export function assertBudget(data: AccountData) {
  const now = Date.now();
  if (spendState(data.usage ?? [], data.spendLimit, now, localOffsetMin(now)).blocks)
    throw new AiError("budget");
}
