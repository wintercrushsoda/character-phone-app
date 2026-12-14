/**
 * 계산기 (X-06). 휴대폰 기본 계산기처럼 한 번에 셈 하나씩 계산한다 (곱셈 먼저 같은 순서는 없다).
 * 화면과 상관없는 순수 계산이라 단추 하나 = press 한 번으로 시험할 수 있다.
 */

export type CalcOp = "+" | "−" | "×" | "÷";
export type CalcKey =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "."
  | "AC"
  | "±"
  | "%"
  | "="
  /** 키보드 Backspace: 지금 쓰는 숫자의 마지막 자리 지우기 (화면 단추는 없음) */
  | "⌫"
  | CalcOp;

export const ERROR = "오류";
/** 한 숫자에 넣을 수 있는 자릿수 */
const MAX_DIGITS = 9;

export interface CalcState {
  /** 지금 화면 숫자 (글자 그대로, 예: "0.", "-12") */
  cur: string;
  /** 셈 기호 앞 숫자 */
  acc: number | null;
  op: CalcOp | null;
  /** 다음 숫자를 새로 쓸 차례 (셈 기호나 = 바로 뒤) */
  fresh: boolean;
  /** 위 작은 줄에 보일 지난 식 ("12 + 3 =") */
  last: string;
}

export const CALC_START: CalcState = { cur: "0", acc: null, op: null, fresh: false, last: "" };

const isOp = (k: CalcKey): k is CalcOp => k === "+" || k === "−" || k === "×" || k === "÷";

function apply(a: number, b: number, op: CalcOp): number {
  if (op === "+") return a + b;
  if (op === "−") return a - b;
  if (op === "×") return a * b;
  return b === 0 ? Number.NaN : a / b;
}

/**
 * 숫자 → 화면 글자. 떠다니는 소수 오차(0.1+0.2)를 지우고, 화면에 들어가게
 * 숫자를 최대 9자리로 맞춘다. 10자리가 넘는 큰 수나 아주 작은 수는 "1.2345e12" 꼴로.
 */
export function showNumber(n: number): string {
  if (!Number.isFinite(n)) return ERROR;
  const r = Number.parseFloat(n.toPrecision(12));
  if (r === 0) return "0";
  const abs = Math.abs(r);
  if (abs >= 10 ** MAX_DIGITS || abs < 1e-8) {
    // 지수 꼴: 앞 숫자는 5자리까지, 끝의 0과 "+"는 뺀다
    const [m = "", e = ""] = r.toExponential(4).split("e");
    return `${m.replace(/\.?0+$/, "")}e${e.replace("+", "")}`;
  }
  const whole = Math.max(1, Math.floor(Math.log10(abs)) + 1);
  const decimals = Math.max(0, MAX_DIGITS - whole);
  const fixed = r.toFixed(decimals);
  const out = decimals > 0 ? fixed.replace(/\.?0+$/, "") : fixed;
  return Number(out) === 0 ? "0" : out;
}

/** 단추 하나를 누른 뒤의 상태 */
export function press(s: CalcState, k: CalcKey): CalcState {
  const broken = s.cur === ERROR;
  const num = broken ? 0 : Number.parseFloat(s.cur);
  if (/^[0-9]$/.test(k)) {
    if (s.fresh || s.cur === "0" || broken)
      return { ...s, cur: k, fresh: false, last: s.fresh && !s.op ? "" : s.last };
    if (s.cur.replace(/[-.]/g, "").length >= MAX_DIGITS) return s;
    return { ...s, cur: s.cur + k };
  }
  if (k === ".") {
    if (s.fresh || broken) return { ...s, cur: "0.", fresh: false };
    return s.cur.includes(".") ? s : { ...s, cur: `${s.cur}.` };
  }
  if (k === "⌫") {
    // 계산 결과나 오류는 고쳐 쓰는 숫자가 아니라서 그대로 둔다
    if (s.fresh || broken) return s;
    const cut = s.cur.slice(0, -1);
    return { ...s, cur: cut === "" || cut === "-" ? "0" : cut };
  }
  // C(지금 숫자만) → AC(모두)
  if (k === "AC") return s.cur !== "0" && !s.fresh ? { ...s, cur: "0" } : CALC_START;
  if (k === "±") {
    if (s.cur === "0" || broken) return s;
    return { ...s, cur: s.cur.startsWith("-") ? s.cur.slice(1) : `-${s.cur}` };
  }
  if (k === "%") return { ...s, cur: showNumber(num / 100) };
  if (k === "=") {
    if (!s.op || s.acc === null) return s;
    const r = apply(s.acc, num, s.op);
    return {
      cur: showNumber(r),
      acc: null,
      op: null,
      fresh: true,
      last: `${showNumber(s.acc)} ${s.op} ${showNumber(num)} =`,
    };
  }
  if (isOp(k)) {
    // 앞 셈이 남아 있으면 먼저 계산하고 이어 간다 (2 + 3 × → 5 ×)
    if (s.op && !s.fresh && s.acc !== null) {
      const r = apply(s.acc, num, s.op);
      return { cur: showNumber(r), acc: r, op: k, fresh: true, last: "" };
    }
    return { ...s, acc: num, op: k, fresh: true, last: "" };
  }
  return s;
}

/** 화면 숫자에 천 단위 쉼표 */
export function prettyNumber(cur: string): string {
  if (cur === ERROR) return cur;
  return cur.replace(
    /^(-?)(\d+)/,
    (_m, sign: string, d: string) => sign + Number(d).toLocaleString("en-US"),
  );
}

/** 위 작은 줄: 지난 식, 또는 고른 셈 ("12 +") */
export function expression(s: CalcState): string {
  return s.last || (s.op && s.acc !== null ? `${showNumber(s.acc)} ${s.op}` : "");
}

/** 지우기 단추 이름: 지금 숫자가 있으면 C, 아니면 AC */
export function clearLabel(s: CalcState): "C" | "AC" {
  return s.cur !== "0" && !s.fresh ? "C" : "AC";
}
