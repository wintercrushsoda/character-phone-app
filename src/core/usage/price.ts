import type { TokenCounts } from "@core/types";

/**
 * 모델별 가격 (100만 토큰당 달러). Anthropic 공개 가격 기준 (2026-11 확인).
 * - 캐시에 적기: 5분 보관 = 입력의 1.25배, 1시간 보관 = 입력의 2배
 * - 캐시에서 읽기: 모델마다 따로 적는다 (Opus·Sonnet 5.5는 입력의 0.05배, 그 밖은 0.1배)
 * - Haiku 5.5는 한 번에 10만 토큰이 넘는 요청이면 값이 오른다 (long)
 * Gemini·직접 입력한 모델은 값을 모른다 (null).
 */
export interface ModelPrice {
  input: number;
  output: number;
  cacheRead: number;
  /** 입력이 이 토큰 수를 넘으면 long 가격 */
  longOver?: number;
  long?: { input: number; output: number; cacheRead: number };
}

const PRICES: { match: RegExp; price: ModelPrice }[] = [
  { match: /^claude-opus-5-5$/, price: { input: 4, output: 20, cacheRead: 0.2 } },
  { match: /^claude-sonnet-5-5$/, price: { input: 2, output: 10, cacheRead: 0.1 } },
  {
    match: /^claude-haiku-5-5$/,
    price: {
      input: 0.1,
      output: 0.5,
      cacheRead: 0.01,
      longOver: 100_000,
      long: { input: 0.5, output: 2.5, cacheRead: 0.05 },
    },
  },
];

export function priceOf(model: string): ModelPrice | null {
  return PRICES.find((p) => p.match.test(model))?.price ?? null;
}

/** AI를 한 번 부른 값 (달러). 가격을 모르면 null */
export function costOf(model: string, t: TokenCounts): number | null {
  const base = priceOf(model);
  if (!base) return null;
  const prompt = t.input + t.cacheWrite + t.cacheWrite1h + t.cacheRead;
  const p = base.long && base.longOver !== undefined && prompt > base.longOver ? base.long : base;
  const sum =
    t.input * p.input +
    t.cacheWrite * p.input * 1.25 +
    t.cacheWrite1h * p.input * 2 +
    t.cacheRead * p.cacheRead +
    t.output * p.output;
  return sum / 1_000_000;
}

/** 원으로 어림할 때 쓰는 환율 */
export const WON_PER_DOLLAR = 1_450;

/** 화면에 보이는 달러: $3.20 · 1센트보다 작은 값은 $0.008처럼 */
export function usdLabel(d: number): string {
  if (d > 0 && d < 0.001) return "$0.001 미만";
  if (d > 0 && d < 0.01) return `$${d.toFixed(3)}`;
  return `$${d.toFixed(2)}`;
}

/** 원 어림값: 약 4,640원 (10원 단위) */
export function wonLabel(d: number): string {
  if (d > 0 && d * WON_PER_DOLLAR < 10) return "10원 미만";
  const won = Math.round((d * WON_PER_DOLLAR) / 10) * 10;
  return `약 ${won.toLocaleString("ko-KR")}원`;
}

/** 토큰 수: 124만 토큰 · 9,800 토큰 */
export function tokenLabel(n: number): string {
  if (n >= 10_000) {
    const man = Math.round(n / 1_000) / 10;
    return `${man.toLocaleString("ko-KR")}만 토큰`;
  }
  return `${Math.round(n).toLocaleString("ko-KR")} 토큰`;
}
