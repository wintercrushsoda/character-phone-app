/**
 * 분석 예상 비용 (어림값). 화면에 "약 $0.42"처럼 보여 준다.
 *
 * 긴 대화는 두 번에 나눠 읽는다 (결정 0038 보완):
 * 1차 읽기 — 묶음마다 싼 모델(Claude면 Haiku 5.5)이 원문을 한 번 읽고 짧은 메모만 남긴다.
 * 2차 합치기 — 고른 모델이 메모들만 읽고 마지막 초안을 쓴다. 원문은 비싼 모델을 거치지 않는다.
 * 묶음이 하나뿐이면 고른 모델이 원문을 바로 한 번 읽는다.
 *
 * - 한국어는 글자 하나가 대략 토큰 하나 안팎이라, 넉넉히 1글자 = 1토큰으로 센다.
 * 값을 모르는 모델(Gemini·직접 입력)은 null.
 */
const PER_MILLION: { match: RegExp; input: number; output: number }[] = [
  { match: /^claude-opus-5-5/, input: 4, output: 20 },
  { match: /^claude-sonnet-5-5/, input: 2, output: 10 },
  { match: /^claude-haiku-5-5/, input: 0.1, output: 0.5 },
];

/** 1차 읽기에 쓰는 싼 모델 (Claude를 쓸 때) */
export const READER_MODEL = "claude-haiku-5-5";

/** 지시문 등 묶음마다 더 읽는 양 */
const PROMPT_IN = 1_500;
/** 1차 메모 하나 (생각 포함) */
const NOTE_OUT = 2_500;
/** 메모 하나를 2차에서 다시 읽는 양 */
const NOTE_IN = 1_200;
/** 마지막 초안 쓰기 (짧게 생각하게 보내므로 생각 포함 이 정도) */
const DRAFT_OUT = 2_500;
/** 1차 읽기를 한꺼번에 몇 묶음씩 보낼지 (너무 많으면 요청 한도에 걸린다) */
export const READ_AT_ONCE = 4;
/** 1차 메모 하나를 받는 데 걸리는 시간 어림 (초) */
const NOTE_SECONDS = 30;
/** 마지막 초안을 쓰는 데 걸리는 시간 어림 (초) */
const DRAFT_SECONDS = 40;
/** 원으로 어림할 때 쓰는 환율 */
export const WON_PER_DOLLAR = 1_450;

const priceOf = (model: string) => PER_MILLION.find((p) => p.match.test(model)) ?? null;

/** 원문을 고른 모델이 바로 읽는지 (1차 모델과 같고 묶음이 하나일 때만) */
export const readsDirect = (model: string, parts: number, reader: string = model) =>
  parts === 1 && model === reader;

/**
 * 예상 비용 내역. read: 1차 읽기(원문) · merge: 고른 모델의 정리. 바로 읽으면 read는 0.
 * chars: 걸러 낸 뒤 글자 수 · parts: 묶음 수 · model: 정리 모델 · reader: 1차 읽기 모델
 */
export function estimateCostSplit(
  model: string,
  chars: number,
  parts: number,
  reader: string = model,
): { read: number; merge: number } | null {
  const main = priceOf(model);
  if (!main || parts < 1) return null;
  if (readsDirect(model, parts, reader))
    return { read: 0, merge: ((chars + PROMPT_IN) * main.input + DRAFT_OUT * main.output) / 1e6 };
  const read = priceOf(reader);
  if (!read) return null;
  return {
    read: ((chars + PROMPT_IN * parts) * read.input + NOTE_OUT * parts * read.output) / 1e6,
    merge: ((PROMPT_IN + NOTE_IN * parts) * main.input + DRAFT_OUT * main.output) / 1e6,
  };
}

/** 예상 비용 합계 (모르는 모델은 null) */
export function estimateCost(
  model: string,
  chars: number,
  parts: number,
  reader: string = model,
): number | null {
  const split = estimateCostSplit(model, chars, parts, reader);
  return split ? split.read + split.merge : null;
}

/** $0.42 · 약 600원. 1센트보다 작으면 "$0.01 미만" */
export function costLabel(dollars: number): { dollars: string; won: string } {
  const won = Math.max(10, Math.round((dollars * WON_PER_DOLLAR) / 10) * 10);
  return {
    dollars: dollars < 0.01 ? "$0.01 미만" : `$${dollars.toFixed(2)}`,
    won: `약 ${won.toLocaleString("ko-KR")}원`,
  };
}

/** 예상 시간(초). 1차 읽기는 READ_AT_ONCE개씩 함께 가므로 묶음 수를 그만큼 나눠 센다 */
export function estimateSeconds(parts: number, direct = false): number {
  if (direct) return DRAFT_SECONDS;
  return Math.ceil(parts / READ_AT_ONCE) * NOTE_SECONDS + DRAFT_SECONDS;
}

/** "약 3분" · 1분 이하는 "1분 안쪽" */
export function timeLabel(seconds: number): string {
  if (seconds <= 60) return "1분 안쪽";
  return `약 ${Math.ceil(seconds / 60)}분`;
}
