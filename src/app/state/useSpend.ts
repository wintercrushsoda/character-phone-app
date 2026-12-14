import {
  localOffsetMin,
  type SpendPreview,
  type SpendState,
  spendPreview,
  spendState,
} from "@core/usage";
import { useAccountData } from "./AccountProvider";
import { useNow } from "./useNow";

/**
 * 지금 비용 한도 상태 (꺼짐 · 여유 · 80% 넘음 · 다 씀). 사용량이 늘거나 날·달이 바뀌면 다시 계산한다.
 * 불러오기 전이면 off.
 */
export function useSpend(): SpendState & { period: "day" | "month"; unit: "usd" | "tokens" } {
  const data = useAccountData();
  const now = useNow();
  const limit = data?.spendLimit ?? null;
  return {
    ...spendState(data?.usage ?? [], limit, now, localOffsetMin(now)),
    period: limit?.period ?? "month",
    unit: limit?.unit ?? "usd",
  };
}

/**
 * 예상 비용이 지금 사용량을 몇 % 늘리나 (가져오기 확인 화면 등). extra는 달러, 토큰 한도면 tokens도.
 * 예: growthPct 18 → "사용량 +18%", limitPct {32, 41} → "이번 달 한도 32% → 41%"
 */
export function useSpendPreview(extra: { dollars: number; tokens?: number }): SpendPreview {
  const data = useAccountData();
  const now = useNow();
  return spendPreview(data?.usage ?? [], data?.spendLimit, now, localOffsetMin(now), extra);
}
