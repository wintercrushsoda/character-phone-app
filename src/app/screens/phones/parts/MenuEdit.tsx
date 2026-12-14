import { Icon } from "@app/ui";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import {
  arrange,
  dropIndex,
  hideItem,
  type MenuLayout,
  moveItem,
  shiftFor,
  showItem,
} from "../menuLayout";
import type { MenuItem } from "./Menu";

/** 줄 높이 (디자인 기준 E4·Q1) */
const ROW_H = 52;

/**
 * 메뉴 편집 목록 (시안 Q1·Q2). "보이는 항목"과 "숨긴 항목" 두 묶음.
 * 왼쪽 빨간 − 로 숨기고 초록 + 로 다시 보인다. 오른쪽 손잡이(≡)를 끌거나 ↑↓ 키로 순서를 바꾼다.
 * 바꿀 때마다 바로 저장한다 (완료를 안 눌러도 남는다).
 */
export function EditList({
  items,
  layout,
  onLayout,
}: {
  items: MenuItem[];
  layout: MenuLayout | undefined;
  onLayout: (layout: MenuLayout) => void;
}) {
  const base = layout ?? { order: [], hidden: [] };
  const { shown, hidden } = arrange(items, base);
  const shownIds = shown.map((i) => i.id);
  const [drag, setDrag] = useState<{ from: number; startY: number; dy: number } | null>(null);
  const to = drag ? dropIndex(drag.from, drag.dy, ROW_H, shown.length) : -1;

  // 키보드로 옮긴 뒤에도 그 손잡이에 초점을 둔다
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => {
    if (!focusId) return;
    handles.current.get(focusId)?.focus();
    setFocusId(null);
  }, [focusId]);

  const onDown = (e: PointerEvent<HTMLButtonElement>, n: number) => {
    // 서랍 끌기·폰 넘기기로 넘어가지 않게 막는다
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ from: n, startY: e.clientY, dy: 0 });
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (drag) setDrag({ ...drag, dy: e.clientY - drag.startY });
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!drag) return;
    if (to !== drag.from) onLayout(moveItem(base, shownIds, drag.from, to));
    setDrag(null);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, n: number, id: string) => {
    const d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const next = n + d;
    if (next < 0 || next >= shown.length) return;
    onLayout(moveItem(base, shownIds, n, next));
    setFocusId(id);
  };

  return (
    <>
      <p className="pm-edit-group">보이는 항목</p>
      {shown.length > 0 && (
        <div className="pm-menu-list pm-edit-list" data-dragging={drag !== null}>
          {shown.map((item, n) => {
            const lifted = drag?.from === n;
            const y = lifted && drag ? drag.dy : drag ? shiftFor(n, drag.from, to, ROW_H) : 0;
            return (
              <div
                key={item.id}
                className="pm-edit-row"
                data-lifted={lifted}
                style={{ transform: `translateY(${y}px)${lifted ? " scale(1.03)" : ""}` }}
              >
                <button
                  type="button"
                  className="pm-edit-toggle"
                  aria-label={`${item.label} 숨기기`}
                  onClick={() => onLayout(hideItem(base, shownIds, item.id))}
                >
                  <span className="pm-edit-dot pm-edit-dot--hide" aria-hidden="true">
                    <Mark kind="minus" />
                  </span>
                </button>
                <span className="pm-menu-icon" aria-hidden>
                  <Icon name={item.icon} size={18} stroke={1.7} />
                </span>
                <span className="pm-menu-main pm-edit-main">
                  <span className="pm-menu-label">{item.label}</span>
                  <button
                    type="button"
                    className="pm-edit-grip"
                    aria-label={`${item.label} 옮기기`}
                    ref={(el) => {
                      if (el) handles.current.set(item.id, el);
                      else handles.current.delete(item.id);
                    }}
                    onPointerDown={(e) => onDown(e, n)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={() => setDrag(null)}
                    onKeyDown={(e) => onKey(e, n, item.id)}
                  >
                    <Mark kind="grip" />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      )}
      {hidden.length > 0 && (
        <>
          <p className="pm-edit-group pm-edit-group--gap">숨긴 항목</p>
          <div className="pm-menu-list pm-edit-hidden">
            {hidden.map((item) => (
              <div key={item.id} className="pm-edit-row">
                <button
                  type="button"
                  className="pm-edit-toggle"
                  aria-label={`${item.label} 보이기`}
                  onClick={() => onLayout(showItem(base, shownIds, item.id))}
                >
                  <span className="pm-edit-dot pm-edit-dot--show" aria-hidden="true">
                    <Mark kind="plus" />
                  </span>
                </button>
                <span className="pm-menu-icon pm-edit-dim" aria-hidden>
                  <Icon name={item.icon} size={18} stroke={1.7} />
                </span>
                <span className="pm-menu-main pm-edit-main">
                  <span className="pm-menu-label pm-edit-dim">{item.label}</span>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="pm-edit-note">
        오른쪽 손잡이를 끌어 순서를 바꿔요. 편집 단추는 숨길 수 없어요.
      </p>
    </>
  );
}

/** 편집 화면에만 쓰는 작은 표시 (−, +, 손잡이 ≡) */
function Mark({ kind }: { kind: "minus" | "plus" | "grip" }) {
  if (kind === "grip") {
    return (
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M5 9h14M5 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none">
      <path
        d={kind === "minus" ? "M5 12h14" : "M12 5v14M5 12h14"}
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
