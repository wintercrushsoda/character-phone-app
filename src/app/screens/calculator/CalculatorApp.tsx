import { StatusBar } from "@app/shell";
import { CALC_START, type CalcKey, clearLabel, expression, press, prettyNumber } from "@core/calc";
import { useEffect, useReducer } from "react";
import "./calculator.css";

/** 단추 배치. 줄을 바꾸려면 여기만 고친다 */
const ROWS: CalcKey[][] = [
  ["AC", "±", "%", "÷"],
  ["7", "8", "9", "×"],
  ["4", "5", "6", "−"],
  ["1", "2", "3", "+"],
  ["0", ".", "="],
];

const ARIA: Partial<Record<CalcKey | "C", string>> = {
  AC: "모두 지우기",
  C: "지우기",
  "±": "부호 바꾸기",
  "%": "퍼센트",
  "÷": "나누기",
  "×": "곱하기",
  "−": "빼기",
  "+": "더하기",
  "=": "계산하기",
  ".": "소수점",
};

/** 키보드 → 단추 (PC에서 숫자판으로도 쓴다) */
const KEYMAP: Record<string, CalcKey> = {
  "/": "÷",
  "*": "×",
  "-": "−",
  "+": "+",
  Enter: "=",
  "=": "=",
  Escape: "AC",
  Backspace: "⌫",
  "%": "%",
  ".": ".",
};

const kindOf = (k: CalcKey) =>
  k === "="
    ? "eq"
    : k === "÷" || k === "×" || k === "−" || k === "+"
      ? "op"
      : k === "AC" || k === "±" || k === "%"
        ? "fn"
        : "num";

/** 계산기 (X-06, 시안 X5). 잠금 암호와 같은 유리 동그라미 단추 */
export function CalculatorApp({ now, battery }: { now: number; battery: number | null }) {
  const [s, dispatch] = useReducer(press, CALC_START);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = /^[0-9]$/.test(e.key) ? (e.key as CalcKey) : KEYMAP[e.key];
      if (!k) return;
      e.preventDefault();
      dispatch(k);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const shown = prettyNumber(s.cur);
  // 쉼표까지 센 글자 수로 크기를 줄여 한 줄에 들어가게 한다
  const size = shown.length > 11 ? 44 : shown.length > 9 ? 52 : shown.length > 7 ? 62 : 78;
  const clear = clearLabel(s);

  return (
    <div className="calc">
      <StatusBar now={now} battery={battery} />
      <div className="calc-body">
        <div className="calc-screen">
          <span className="calc-expr num">{expression(s)}</span>
          <span
            className="calc-disp num"
            role="status"
            aria-live="polite"
            aria-label={`화면 ${shown}`}
            style={{ fontSize: size }}
          >
            {shown}
          </span>
        </div>
        <fieldset className="calc-keys" aria-label="계산기 단추">
          {ROWS.flat().map((k) => {
            const label = k === "AC" ? clear : k;
            const kind = kindOf(k);
            return (
              <button
                key={k}
                type="button"
                className="calc-key tap"
                data-kind={kind}
                data-on={(kind === "op" && s.op === k && s.fresh) || undefined}
                data-wide={k === "0" || undefined}
                aria-label={ARIA[label] ?? label}
                onClick={() => dispatch(k)}
              >
                {label}
              </button>
            );
          })}
        </fieldset>
      </div>
    </div>
  );
}
