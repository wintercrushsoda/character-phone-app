import { Icon } from "@app/ui";
import { plainActs } from "@core/acts";
import type { Message } from "@core/types";
import { COPY } from "../copy";
import { MESSAGE_MENU, type MessageDo, visibleItems } from "../menus";
import { PhotoImage } from "./MessageRow";
import { useOverlay } from "./useEscape";

/** 말풍선을 길게 누르면: 그 말풍선만 남기고 뒤를 흐린 뒤 메뉴 (C-08, C-09) */
export function MessageMenu({
  message,
  mine,
  canRegenerate,
  acts,
  onDo,
  onClose,
}: {
  message: Message;
  mine: boolean;
  /** 행동 묘사를 보여 주는지. 미리 보기는 별표 없이 (시안 F9) */
  acts: boolean;
  canRegenerate: boolean;
  onDo: (what: MessageDo) => void;
  onClose: () => void;
}) {
  const ref = useOverlay<HTMLDivElement>(onClose);
  const isPhoto = message.photoIds.length > 0;
  const items = visibleItems(MESSAGE_MENU, { isPhoto, canRegenerate });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 바깥(흐린 곳)을 누르면 닫힌다. 키보드는 Esc로 닫는다
    // biome-ignore lint/a11y/useKeyWithClickEvents: 위와 같음
    <div
      ref={ref}
      className="ms-focus"
      data-mine={mine}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {isPhoto ? (
        <span className="ms-photo ms-focus-copy" aria-hidden="true">
          <PhotoImage refId={message.photoIds[0] ?? ""} />
        </span>
      ) : (
        <span className="ms-bubble ms-focus-copy" data-mine={mine} aria-hidden="true">
          {plainActs(message.text, acts)}
        </span>
      )}
      <div className="ms-menu glass-dark" role="menu" aria-label={COPY.messageMenu}>
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            role="menuitem"
            className="ms-menu-item"
            data-danger={it.danger || undefined}
            onClick={() => onDo(it.id)}
          >
            {it.label}
            <Icon name={it.icon} size={20} />
          </button>
        ))}
      </div>
    </div>
  );
}
