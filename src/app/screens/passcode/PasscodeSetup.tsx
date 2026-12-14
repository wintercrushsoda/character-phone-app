import { StatusBar } from "@app/shell";
import { useCallback, useRef, useState } from "react";
import { Dots, Keypad, LockIcon } from "./parts/Keypad";
import { addDigit, nextSetup, type SetupStep } from "./passcode";
import "./passcode.css";

/**
 * 잠금 암호 정하기 (P-02). 폰 설정에서 연다.
 * 새 암호 → 한 번 더 → 같으면 저장, 다르면 흔들고 처음부터.
 */
export function PasscodeSetup({
  now,
  battery,
  onSave,
  onClose,
}: {
  now: number;
  battery: number | null;
  onSave: (code: string) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<SetupStep>("first");
  const [first, setFirst] = useState("");
  const [code, setCode] = useState("");
  const [mismatch, setMismatch] = useState(false);
  const [shakes, setShakes] = useState(0);
  const [turns, setTurns] = useState(0);
  const busy = useRef(false);

  const onDigit = useCallback(
    (d: string) => {
      if (step === "done" || busy.current) return;
      const next = addDigit(code, d);
      setCode(next);
      if (next.length < 4) return;
      busy.current = true;
      // 네 자리를 잠깐 보여 준 뒤 다음 단계로
      setTimeout(() => {
        busy.current = false;
        const r = nextSetup(step, first, next);
        setStep(r.step);
        setFirst(r.first);
        setCode("");
        setMismatch(r.mismatch);
        if (r.step !== "done") setTurns((n) => n + 1);
        if (r.mismatch) setShakes((n) => n + 1);
        if (r.step === "done") onSave(next);
      }, 180);
    },
    [code, first, step, onSave],
  );
  const onDelete = useCallback(() => setCode((c) => c.slice(0, -1)), []);

  const done = step === "done";
  const hint = mismatch
    ? "두 번이 달라요. 다시 정해 주세요"
    : step === "again"
      ? "확인을 위해 같은 숫자를 넣어 주세요"
      : "숫자 네 자리";

  return (
    <div className="pc">
      <StatusBar now={now} battery={battery} />
      {done ? (
        <div className="pc-done">
          <span className="pc-check glass-button">
            <svg
              aria-hidden="true"
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--p-soft)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          <h2 className="pc-title">암호를 정했어요</h2>
          <p className="pc-done-text">
            이 폰을 열 때마다 물어봐요.
            <br />
            잊어버리면 폰 관리에서 지울 수 있어요.
          </p>
          <button type="button" className="pc-primary" onClick={onClose}>
            완료
          </button>
        </div>
      ) : (
        <>
          <LockIcon />
          <h2
            key={turns}
            className={`pc-title${turns > 0 ? " pc-step-in" : ""}`}
            aria-live="polite"
          >
            {step === "again" ? "한 번 더 입력" : "새 암호 입력"}
          </h2>
          <Dots count={code.length} shakes={shakes} />
          <p className="pc-hint" data-error={mismatch} aria-live="polite">
            {hint}
          </p>
          <Keypad
            onDigit={onDigit}
            onDelete={onDelete}
            onCancel={onClose}
            canDelete={code.length > 0 && code.length < 4}
          />
        </>
      )}
    </div>
  );
}
