import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import { DELETE_COPY as T } from "../copy";

/**
 * 폰 카드 메뉴 (시안 X1·X2): 폰 카드를 길게 누르거나(PC는 오른쪽 클릭) 연다.
 * 폰 설정 열기 · 이름 바꾸기 · 꾸미기, 굵은 구분선, 맨 아래 빨간 "이 폰 지우기".
 * 자리는 부르는 쪽이 정한다(모바일은 카드 오른쪽 아래에 겹쳐, PC는 카드 오른쪽 옆).
 */
export function PhoneContext({
  name,
  style,
  onClose,
  onSettings,
  onRename,
  onDecorate,
  onDelete,
}: {
  name: string;
  style: CSSProperties;
  onClose: () => void;
  onSettings: () => void;
  onRename: () => void;
  onDecorate: () => void;
  onDelete: () => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
  }, []);

  // 위·아래 화살표로 항목 사이를 옮긴다
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  };

  const row = (label: string, icon: ReactNode, onPick: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      className="pm-ctx-item"
      data-danger={danger || undefined}
      ref={label === T.ctxSettings ? first : undefined}
      onClick={() => {
        onClose();
        onPick();
      }}
    >
      {label}
      {icon}
    </button>
  );

  return (
    <>
      <button
        type="button"
        className="pm-ctx-scrim mo-scrim"
        aria-label={T.cancel}
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        className="pm-ctx"
        role="menu"
        aria-label={T.ctxLabel(name)}
        style={style}
        onKeyDown={onKey}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {row(T.ctxSettings, <SlidersIcon />, onSettings)}
        {row(T.ctxRename, <PenIcon />, onRename)}
        {row(T.ctxDecorate, <PictureIcon />, onDecorate)}
        {row(T.menu, <TrashIcon />, onDelete, true)}
      </div>
    </>
  );
}

const svg = {
  width: 19,
  height: 19,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

function SlidersIcon() {
  return (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
      <circle cx="15" cy="8" r="2" />
      <circle cx="9" cy="16" r="2" />
    </svg>
  );
}

function PenIcon() {
  return (
    <svg aria-hidden="true" {...svg}>
      <path d="M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z" />
    </svg>
  );
}

function PictureIcon() {
  return (
    <svg aria-hidden="true" {...svg}>
      <rect x="3.5" y="5" width="17" height="14" rx="3" />
      <circle cx="15.5" cy="9.5" r="1.5" />
      <path d="M4 17l5-5 4 4 2.5-2.5L20 18" />
    </svg>
  );
}

/** 휴지통 (지우기 창·폰 설정에서도 쓴다) */
export function TrashIcon({ size = 19 }: { size?: number }) {
  return (
    <svg aria-hidden="true" {...svg} width={size} height={size}>
      <path d="M5 7h14M10 7V5h4v2M7 7l1 12a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-12" />
      <path d="M10.5 11v5M13.5 11v5" />
    </svg>
  );
}
