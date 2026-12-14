import { snoozeBackupNudge, useBackupStatus } from "@app/backup";
import { backupHref, navigate } from "@app/state";
import { Icon } from "@app/ui";
import { BACKUP_COPY as C } from "./copy";
import { exportOnOpen } from "./useExport";

/**
 * 오래되면 알림 (시안 B1 장면 1, D-05). 폰 관리 화면에만 뜬다.
 * 모바일은 독 위 48px 알약, PC는 오른쪽 위 52px 알약 (CSS가 나눈다).
 * "지금 백업"은 백업 화면을 열고 바로 내보내기를 시작한다.
 */
export function BackupNudge({ now, hidden }: { now: number; hidden?: boolean }) {
  const s = useBackupStatus(now);
  if (!s.due || hidden) return null;
  return (
    <div className="bk-nudge" role="status">
      <span className="bk-nudge-icon" aria-hidden="true">
        <Icon name="export" size={16} stroke={2} />
      </span>
      <span className="bk-nudge-text">{s.days === null ? C.nudgeNever : C.nudge(s.days)}</span>
      <button
        type="button"
        className="bk-nudge-go tap"
        onClick={() => {
          exportOnOpen();
          navigate(backupHref);
        }}
      >
        {C.nudgeGo}
      </button>
      <button type="button" className="bk-nudge-later tap" onClick={() => snoozeBackupNudge(now)}>
        {C.later}
      </button>
    </div>
  );
}
