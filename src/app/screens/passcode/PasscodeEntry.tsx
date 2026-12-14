import { StatusBar } from "@app/shell";
import { useCallback, useEffect, useRef, useState } from "react";
import { Dots, Keypad, LockIcon } from "./parts/Keypad";
import { addDigit, checkEntry } from "./passcode";
import "./passcode.css";

/**
 * 잠금 암호 입력 (P-02). 잠금화면을 위로 밀었을 때 암호가 있으면 나온다.
 * 맞으면 자물쇠가 열리고 잠깐 뒤 onDone, 틀리면 흔들고 비운다.
 */
export function PasscodeEntry({
  passcode,
  now,
  battery,
  active,
  onDone,
  onCancel,
}: {
  passcode: string;
  now: number;
  battery: number | null;
  /** 이 화면이 보일 때만 키보드를 받는다 */
  active: boolean;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [code, setCode] = useState("");
  const [ok, setOk] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [shakes, setShakes] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // 다시 보일 때마다 처음 상태로
  useEffect(() => {
    if (!active) return;
    setCode("");
    setOk(false);
    setWrong(false);
    setShakes(0);
    return () => clearTimeout(timer.current);
  }, [active]);

  const onDigit = useCallback(
    (d: string) => {
      if (ok || code.length >= 4) return;
      const next = addDigit(code, d);
      setCode(next);
      setWrong(false);
      const result = checkEntry(next, passcode);
      if (result === "ok") {
        setOk(true);
        timer.current = setTimeout(onDone, 260);
      } else if (result === "wrong") {
        // 네 자리를 잠깐 보여 준 뒤 흔들고 비움
        timer.current = setTimeout(() => {
          setCode("");
          setWrong(true);
          setShakes((n) => n + 1);
        }, 140);
      }
    },
    [code, ok, passcode, onDone],
  );
  const onDelete = useCallback(() => !ok && setCode((c) => c.slice(0, -1)), [ok]);

  return (
    <div className="pc">
      <StatusBar lock now={now} battery={battery} />
      <LockIcon open={ok} />
      <h2 className="pc-title">암호 입력</h2>
      <Dots count={code.length} shakes={shakes} done={ok} />
      <p className="pc-hint pc-hint--error" aria-live="polite" data-show={wrong}>
        암호가 달라요
      </p>
      <Keypad
        onDigit={onDigit}
        onDelete={onDelete}
        onCancel={onCancel}
        canDelete={code.length > 0 && !ok}
        disabled={!active || ok}
      />
    </div>
  );
}
