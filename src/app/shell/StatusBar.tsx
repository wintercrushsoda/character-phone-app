import { formatClock } from "@core/summary";
import { BgPill } from "./BgPill";

/** 폰 맨 위 상태바 (P-06). 잠금화면은 왼쪽을 비우고(큰 시계가 따로 있다), 그 밖의 화면은 시계를 왼쪽에 둔다. */
export function StatusBar({
  lock,
  now,
  battery,
}: {
  /** 잠금화면·암호 화면이면 왼쪽을 비운다 */
  lock?: boolean;
  now: number;
  battery: number | null;
}) {
  return (
    <div className={`statusbar num${lock ? " statusbar--lock" : ""}`}>
      <span>{lock ? null : formatClock(now)}</span>
      {/* 뒤에서 도는 가져오기 (시안 I3·I4) */}
      <span className="statusbar-center">
        <BgPill compact />
      </span>
      <span className="statusbar-right" aria-hidden="true">
        <svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <span className="statusbar-battery">
          <span style={{ width: `${battery ?? 100}%` }} />
        </span>
      </span>
    </div>
  );
}
