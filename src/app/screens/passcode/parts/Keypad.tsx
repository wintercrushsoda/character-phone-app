import { useEffect } from "react";

const ROWS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", ""];

/** 유리 동그라미 숫자판 + 아래 "취소 · 지우기". PC는 숫자 키·Backspace·Esc도 된다. */
export function Keypad({
  onDigit,
  onDelete,
  onCancel,
  canDelete,
  disabled = false,
}: {
  onDigit: (d: string) => void;
  onDelete: () => void;
  onCancel: () => void;
  canDelete: boolean;
  disabled?: boolean;
}) {
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        onDigit(e.key);
      } else if (e.key === "Backspace") onDelete();
      else if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [disabled, onDigit, onDelete, onCancel]);

  return (
    <>
      <div className="pc-keys">
        {ROWS.map((d, i) =>
          d ? (
            <button
              key={d}
              type="button"
              className="pc-key glass-button num"
              disabled={disabled}
              onClick={() => onDigit(d)}
            >
              {d}
            </button>
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: 빈 칸 두 개는 자리만 차지하고 바뀌지 않는다
            <span key={`gap${i}`} aria-hidden="true" />
          ),
        )}
      </div>
      <div className="pc-bottom">
        <button type="button" className="pc-text" onClick={onCancel}>
          취소
        </button>
        <button
          type="button"
          className="pc-text"
          onClick={onDelete}
          data-hidden={!canDelete}
          aria-hidden={!canDelete}
          tabIndex={canDelete ? undefined : -1}
        >
          지우기
        </button>
      </div>
    </>
  );
}

/** 입력한 자리 동그라미 4개. shakes가 바뀔 때마다 옆으로 작게 흔들린다 */
export function Dots({
  count,
  shakes,
  done = false,
}: {
  count: number;
  shakes: number;
  done?: boolean;
}) {
  return (
    <div
      key={shakes}
      className={`pc-dots${shakes > 0 ? " pc-shake" : ""}`}
      role="img"
      aria-label={`4자리 중 ${count}자리 입력함`}
    >
      {[0, 1, 2, 3].map((n) => (
        <span key={n} className="pc-dot" data-on={n < count} data-done={done && n < count} />
      ))}
    </div>
  );
}

/** 자물쇠. open이면 고리가 열린 모양 */
export function LockIcon({ open = false }: { open?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="pc-lock"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d={open ? "M8 10.5V7a4 4 0 0 1 7.6-1.7" : "M8 10.5V7a4 4 0 0 1 8 0v3.5"} />
    </svg>
  );
}
