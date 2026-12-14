import { useBackLayer } from "@app/state";
import { useEffect, useRef } from "react";

export interface SheetAction {
  label: string;
  /** main: 흰 단추(권하는 쪽) · plain: 유리 단추 · danger: 지우기 */
  tone: "main" | "plain" | "danger";
  onPick: () => void;
}

export interface SheetSpec {
  title: string;
  body?: string;
  actions: SheetAction[];
}

/** 아래에서 올라오는 확인 서랍. 바깥을 누르거나 Esc로 닫는다. 열리면 첫 단추에 초점 */
export function Sheet({ spec, onClose }: { spec: SheetSpec; onClose: () => void }) {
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
        className="pf-sheet mo-sheet glass-dark"
        role="dialog"
        aria-modal="true"
        aria-label={spec.title}
      >
        <p className="pf-sheet-title">{spec.title}</p>
        {spec.body && <p className="pf-sheet-body">{spec.body}</p>}
        <div className="pf-sheet-actions">
          {spec.actions.map((a) => (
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
      </div>
    </>
  );
}
