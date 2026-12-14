import { Icon } from "@app/ui";
import type { MouseEvent, ReactNode } from "react";

/**
 * 아래 유리 독. 주 행동 하나만 흰 동그라미 → 꾸미기 → 구분선 → 메뉴.
 * 새 폰 화면에서는 "만들기"가 주 행동.
 */
export function Dock({
  label,
  openHref,
  onOpen,
  onCreate,
  onDecorate,
  onMenu,
  menuOpen,
}: {
  label: string;
  /** 폰이면 그 폰 주소, 새 폰 화면이면 null */
  openHref: string | null;
  onOpen: (e: MouseEvent) => void;
  onCreate: () => void;
  onDecorate: () => void;
  onMenu: () => void;
  menuOpen: boolean;
}) {
  return (
    <nav className="pm-dock glass-dock" aria-label={label}>
      {openHref === null ? (
        <Action icon="plus" primary onClick={onCreate}>
          만들기
        </Action>
      ) : (
        <>
          <a href={openHref} className="pm-act" draggable={false} onClick={onOpen}>
            <span className="pm-act-circle pm-act-circle--primary">
              <Icon name="open" size={20} stroke={1.9} />
            </span>
            열기
          </a>
          <Action icon="edit" onClick={onDecorate}>
            꾸미기
          </Action>
        </>
      )}
      <span className="pm-dock-divider" aria-hidden="true" />
      <button
        type="button"
        className="pm-act"
        onClick={onMenu}
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
      >
        <span className="pm-act-circle">
          <Icon name="grid" size={20} stroke={1.9} />
        </span>
        메뉴
      </button>
    </nav>
  );
}

function Action({
  icon,
  primary = false,
  onClick,
  children,
}: {
  icon: "plus" | "edit";
  primary?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="pm-act" onClick={onClick}>
      <span className={`pm-act-circle${primary ? " pm-act-circle--primary" : ""}`}>
        <Icon name={icon} size={20} stroke={1.9} />
      </span>
      {children}
    </button>
  );
}
