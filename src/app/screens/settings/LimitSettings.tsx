import { setLimitChoice, useLimitChoice } from "@app/ai";
import { useAccountData } from "@app/state";
import { Icon } from "@app/ui";
import { type LimitChoice, PER_PAIR_STEPS, stepLimit, TOTAL_STEPS } from "@core/budget";
import { usedToday } from "@core/initiative";
import { useEffect, useRef, useState } from "react";
import { COPY } from "./copy";

const T = COPY.limits;

/**
 * 먼저 톡 하루 한도 (I-07, 시안 F1·F2). 오늘 쓴 횟수 막대 · 한도 지키기 스위치 ·
 * 페어 하나당 / 모두 합쳐서 −/+ 알약. 스위치를 끌 때는 비용 경고 창을 먼저 띄운다.
 */
export function LimitSettings() {
  const data = useAccountData();
  const c = useLimitChoice();
  const [asking, setAsking] = useState(false);
  const used = data ? usedToday(data, Date.now(), -new Date().getTimezoneOffset()) : 0;
  const set = (patch: Partial<LimitChoice>) => setLimitChoice({ ...c, ...patch });

  return (
    <>
      <span className="st-label" id="st-limits">
        {T.title}
      </span>
      <div className="st-limits st-glass" data-on={c.on}>
        <div className="st-used">
          <div className="st-used-head">
            <span>{T.used}</span>
            <span className="num">{c.on ? T.usedOf(used, c.total) : T.usedNoCap(used)}</span>
          </div>
          <div className="st-used-track" aria-hidden="true">
            <span
              style={{
                width: c.on ? `${Math.min(100, Math.round((used / c.total) * 100))}%` : "100%",
              }}
            />
          </div>
        </div>
        <button
          type="button"
          className="st-row st-switch-row"
          role="switch"
          aria-checked={c.on}
          onClick={() => (c.on ? setAsking(true) : set({ on: true }))}
        >
          <span className="st-tile" aria-hidden="true">
            <Icon name="gauge" size={18} stroke={1.8} />
          </span>
          <span className="st-row-label">{T.keep}</span>
          <span className="st-switch" data-on={c.on} aria-hidden="true" />
        </button>
        <Stepper
          label={T.perPair}
          value={c.perPair}
          off={!c.on}
          onStep={(d) => set({ perPair: stepLimit(PER_PAIR_STEPS, c.perPair, d) })}
        />
        <Stepper
          label={T.total}
          value={c.total}
          off={!c.on}
          onStep={(d) => set({ total: stepLimit(TOTAL_STEPS, c.total, d) })}
        />
      </div>
      <p className="st-foot st-limits-hint" data-off={!c.on}>
        {c.on ? T.hint : T.hintOff}
      </p>
      {asking && (
        <AskOff
          onCancel={() => setAsking(false)}
          onOff={() => {
            setAsking(false);
            set({ on: false });
          }}
        />
      )}
    </>
  );
}

function Stepper({
  label,
  value,
  off,
  onStep,
}: {
  label: string;
  value: number;
  off: boolean;
  onStep: (d: 1 | -1) => void;
}) {
  return (
    <div className="st-step-row" data-off={off}>
      <span>{label}</span>
      <span className="st-step">
        <button type="button" aria-label={T.less(label)} disabled={off} onClick={() => onStep(-1)}>
          −
        </button>
        <span className="num" aria-live="polite">
          {T.times(value)}
        </span>
        <button type="button" aria-label={T.more(label)} disabled={off} onClick={() => onStep(1)}>
          +
        </button>
      </span>
    </div>
  );
}

/** 한도 끄기 확인 창 (가운데) */
function AskOff({ onCancel, onOff }: { onCancel: () => void; onOff: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancel.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCancel]);
  return (
    <div className="st-pop-wrap">
      <button type="button" className="st-pop-scrim" aria-label={T.cancel} onClick={onCancel} />
      <div
        className="st-pop"
        role="alertdialog"
        aria-labelledby="st-pop-title"
        aria-describedby="st-pop-body"
      >
        <div className="st-pop-text">
          <p id="st-pop-title">{T.askTitle}</p>
          <p id="st-pop-body">{T.askBody}</p>
        </div>
        <div className="st-pop-actions">
          <button type="button" ref={cancel} onClick={onCancel}>
            {T.cancel}
          </button>
          <button type="button" className="st-pop-danger" onClick={onOff}>
            {T.off}
          </button>
        </div>
      </div>
    </div>
  );
}
