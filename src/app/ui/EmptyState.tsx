import { Icon, type IconName } from "./icons";

/**
 * 빈 화면 (E3): 모든 앱에서 같은 모양.
 * 유리 동그라미 속 아이콘 → 한 줄 → 흰 알약 단추. 긴 설명은 두지 않는다.
 * 부모는 위치가 잡힌 상자(position)여야 한다. 기본 높이는 상태줄 아래 목록 상자 기준.
 */
export function EmptyState({
  icon,
  text,
  action,
  onAction,
}: {
  icon: IconName;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon" aria-hidden>
        <Icon name={icon} size={34} stroke={1.5} />
      </span>
      <p className="empty-state-text">{text}</p>
      {action && onAction && (
        <button type="button" className="empty-state-action tap" onClick={onAction}>
          <Icon name="plus" size={18} stroke={2.2} />
          {action}
        </button>
      )}
    </div>
  );
}
