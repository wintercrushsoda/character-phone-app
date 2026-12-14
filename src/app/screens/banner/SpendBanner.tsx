import { useNow, useSpend } from "@app/state";
import { Icon } from "@app/ui";
import { dayOf, localOffsetMin, tokenLabel, usdLabel } from "@core/usage";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { SPEND_COPY as T } from "./copy";

/** 머무는 시간 (시안 C1: 4초 뒤 올라감) */
const SHOW_MS = 4000;
const DISMISS_PX = 30;
/** 이미 띄운 배너 (기간 + 단계). 같은 기간에 같은 단계는 한 번만 */
const SEEN_KEY = "cp.spendBanner.seen.v1";

function seenList(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function markSeen(key: string) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seenList(), key].slice(-20)));
  } catch {
    // 저장이 막힌 브라우저면 이번 실행 동안만 (아래 ref가 막는다)
  }
}

/**
 * 비용 한도 배너 (시안 C1). 폰 맨 위 유리 알림으로 80%와 100%에서 한 번씩만 뜬다.
 * 4초 뒤 올라가고, ×나 위로 밀어 닫는다. 대화 화면에 비용을 늘 보여 주지 않으려고 이때만 알린다.
 */
export function SpendBanner() {
  const spend = useSpend();
  const now = useNow();
  const [shown, setShown] = useState<"near" | "warn" | "stop" | null>(null);
  const [visible, setVisible] = useState(false);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const y0 = useRef(0);
  const timer = useRef(0);
  const local = useRef(new Set<string>());

  const day = dayOf(now, localOffsetMin(now));
  const when = spend.period === "day" ? day : day.slice(0, 7);
  const step = spend.level === "near" ? "near" : spend.level === "over" ? "over" : null;
  const key = step ? `${spend.period}:${when}:${step}` : "";

  useEffect(() => {
    if (!key || local.current.has(key) || seenList().includes(key)) return;
    local.current.add(key);
    markSeen(key);
    setShown(step === "near" ? "near" : spend.blocks ? "stop" : "warn");
    setVisible(true);
    setDy(0);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setVisible(false), SHOW_MS);
  }, [key, step, spend.blocks]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!shown) return null;
  const per = T.per[spend.period];
  const cap = spend.unit === "tokens" ? tokenLabel(spend.limit) : usdLabel(spend.limit);
  const used = spend.unit === "tokens" ? tokenLabel(spend.spent) : usdLabel(spend.spent);
  const title =
    shown === "near" ? T.nearTitle(per) : shown === "warn" ? T.warnTitle(per) : T.stopTitle;
  const body =
    shown === "near"
      ? T.nearBody(cap, used)
      : shown === "warn"
        ? T.warnBody
        : T.stopBody(spend.period);

  return (
    <div
      className="nb sb"
      role="status"
      aria-live="polite"
      data-show={visible}
      data-drag={dragging || undefined}
      style={visible ? ({ "--nb-y": `${Math.min(0, dy)}px` } as CSSProperties) : undefined}
    >
      <div
        className="nb-card sb-card"
        data-level={shown}
        onPointerDown={(e) => {
          y0.current = e.clientY;
          window.clearTimeout(timer.current);
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const d = e.clientY - y0.current;
          setDy(d < 0 ? d : d * 0.15);
        }}
        onPointerUp={() => {
          setDragging(false);
          if (dy < -DISMISS_PX) setVisible(false);
          else {
            setDy(0);
            timer.current = window.setTimeout(() => setVisible(false), SHOW_MS);
          }
        }}
        onPointerCancel={() => {
          setDragging(false);
          setDy(0);
        }}
      >
        <span className="sb-row">
          <span className="sb-icon" aria-hidden="true">
            <Icon name="gauge" size={20} stroke={1.9} />
          </span>
          <span className="sb-body">
            <span className="sb-head">
              <span>{T.app}</span>
              <span>{T.now}</span>
            </span>
            <span className="sb-title">{title}</span>
            <span className="sb-text">{body}</span>
          </span>
          <button
            type="button"
            className="sb-close"
            aria-label={T.close}
            tabIndex={visible ? 0 : -1}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setVisible(false)}
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </span>
      </div>
    </div>
  );
}
