/**
 * 분석 예상 비용 (어림값). 화면에 "약 $0.42"처럼 보여 준다.
 * - 한국어는 글자 하나가 대략 토큰 하나 안팎이라, 넉넉히 1글자 = 1토큰으로 센다.
 * - 묶음마다 지시문·지난 초안(약 3천 토큰)을 더 읽고, 생각과 초안 쓰기로 약 4천 토큰을 쓴다고 본다.
 * 값을 모르는 모델(Gemini·직접 입력)은 null.
 */
const PER_MILLION: { match: RegExp; input: number; output: number }[] = [
  { match: /^claude-opus-5-5/, input: 4, output: 20 },
  { match: /^claude-sonnet-5-5/, input: 2, output: 10 },
  { match: /^claude-haiku-5-5/, input: 0.1, output: 0.5 },
];

const EXTRA_IN = 3_000;
const OUT_PER_PART = 4_000;
/** 원으로 어림할 때 쓰는 환율 */
export const WON_PER_DOLLAR = 1_450;

export function estimateCost(model: string, chars: number, parts: number): number | null {
  const price = PER_MILLION.find((p) => p.match.test(model));
  if (!price || parts < 1) return null;
  const input = chars + EXTRA_IN * parts;
  const output = OUT_PER_PART * parts;
  return (input * price.input + output * price.output) / 1_000_000;
}

/** $0.42 · 약 600원. 1센트보다 작으면 "$0.01 미만" */
export function costLabel(dollars: number): { dollars: string; won: string } {
  const won = Math.max(10, Math.round((dollars * WON_PER_DOLLAR) / 10) * 10);
  return {
    dollars: dollars < 0.01 ? "$0.01 미만" : `$${dollars.toFixed(2)}`,
    won: `약 ${won.toLocaleString("ko-KR")}원`,
  };
}
