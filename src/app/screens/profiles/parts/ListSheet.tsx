import { useBackLayer } from "@app/state";
import { Icon } from "@app/ui";
import { type ReactNode, useEffect, useRef } from "react";
import type { SheetAction } from "./Sheet";

/** 서랍 안 고르기 줄 하나 */
export interface ListRow {
  key: string;
  face: ReactNode;
  name: string;
  sub?: string;
  /** 고르기(radio)면 지금 고른 줄 */
  checked?: boolean;
  /** 오른쪽 끝 표시: 고른 줄 체크 또는 담기(+) */
  end?: "check" | "plus";
  onPick: () => void;
}

/**
 * 사진이 있는 줄을 고르는 서랍 (캐릭터·나 고르기, 페어 담기).
 * 맨 아래에 "새로 만들기" 줄(extra)과 단추(actions)를 붙일 수 있다. 바깥·Esc로 닫는다.
 */
export function ListSheet({
  title,
  body,
  rows,
  radio = false,
  extra,
  actions = [],
  onClose,
}: {
  title: string;
  body?: string;
  rows: ListRow[];
  radio?: boolean;
  extra?: { label: string; onPick: () => void };
  actions?: SheetAction[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // 브라우저·기기 뒤로 가기로도 닫힌다
  useBackLayer(true, () => close.current());
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  return (
    <>
      <div className="pf-sheet-veil mo-scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={ref}
        className="pf-sheet pf-sheet--list mo-sheet glass-dark"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <p className="pf-sheet-title">{title}</p>
        {body && <p className="pf-sheet-body">{body}</p>}
        {radio ? (
          <div className="pf-pick" role="radiogroup" aria-label={title}>
            {rows.map((r) => (
              // biome-ignore lint/a11y/useSemanticElements: 사진이 있는 줄은 input radio로 그리기 어려워 버튼에 radio 역할을 준다
              <button
                key={r.key}
                type="button"
                className="pf-pick-row"
                role="radio"
                aria-checked={!!r.checked}
                data-on={!!r.checked}
                onClick={r.onPick}
              >
                <RowBody row={r} />
              </button>
            ))}
            {extra && <ExtraRow {...extra} />}
          </div>
        ) : (
          <div className="pf-pick">
            {rows.map((r) => (
              <button key={r.key} type="button" className="pf-pick-row" onClick={r.onPick}>
                <RowBody row={r} />
              </button>
            ))}
            {extra && <ExtraRow {...extra} />}
          </div>
        )}
        {actions.length > 0 && (
          <div className="pf-sheet-actions pf-sheet-actions--tight">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                className="pf-sheet-btn pf-press"
                data-tone={a.tone}
                onClick={a.onPick}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function RowBody({ row }: { row: ListRow }) {
  return (
    <>
      {row.face}
      <span className="pf-row-text">
        <span className="pf-row-name">{row.name}</span>
        {row.sub && <span className="pf-row-sub">{row.sub}</span>}
      </span>
      {row.end === "check" && row.checked && <Icon name="check" size={20} stroke={2.2} />}
      {row.end === "plus" && (
        <span className="pf-pick-add" aria-hidden="true">
          <Icon name="plus" size={15} stroke={2.2} />
        </span>
      )}
    </>
  );
}

function ExtraRow({ label, onPick }: { label: string; onPick: () => void }) {
  return (
    <button type="button" className="pf-pick-row pf-pick-row--extra" onClick={onPick}>
      <span className="pf-pick-new" aria-hidden="true">
        <Icon name="plus" size={18} stroke={2} />
      </span>
      <span className="pf-row-name">{label}</span>
    </button>
  );
}
