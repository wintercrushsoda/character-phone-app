import { StatusBar } from "@app/shell";
import { BubbleIcon } from "@app/ui";
import { formatClock, formatLongDate, type PhoneSummary } from "@core/summary";
import { CapNotice } from "./CapNotice";
import "./lock.css";

const RING = 2 * Math.PI * 27;

/**
 * 잠금화면 (P-01, P-04). 상태바 → 날짜 → 큰 시계 → 위젯 3개 → 겹쳐 쌓인 알림 → "위로 밀어서 열기".
 * preview면 폰 관리 화면의 썸네일로 쓰여서 아무것도 누를 수 없다.
 */
export function LockScreen({
  summary,
  now,
  battery,
  onUnlock,
  preview = false,
}: {
  summary: PhoneSummary;
  now: number;
  battery: number | null;
  onUnlock?: () => void;
  preview?: boolean;
}) {
  const { phone, notice } = summary;
  return (
    <div className="lock">
      <StatusBar lock now={now} battery={battery} />
      <span className="lock-date">{formatLongDate(now)}</span>
      <span className="lock-clock num">{formatClock(now)}</span>

      <div className="lock-widgets">
        {summary.togetherLabel && (
          <span className="lock-widget lock-widget--wide glass-widget">
            <span className="lock-widget-label">{summary.togetherLabel}</span>
            <span className="lock-widget-value num">D+{summary.days}</span>
          </span>
        )}
        {battery !== null && (
          <span
            className="lock-widget lock-widget--round glass-widget"
            role="img"
            aria-label={`배터리 ${battery}%`}
          >
            <svg
              aria-hidden="true"
              className="lock-ring"
              width="68"
              height="68"
              viewBox="0 0 68 68"
            >
              <circle cx="34" cy="34" r="27" stroke="rgba(255,255,255,0.22)" />
              <circle
                cx="34"
                cy="34"
                r="27"
                stroke="#fff"
                strokeDasharray={`${(RING * battery) / 100} ${RING}`}
              />
            </svg>
            <span className="lock-round-value num">{battery}</span>
          </span>
        )}
        <span
          className="lock-widget lock-widget--round glass-widget"
          role="img"
          aria-label={`안 읽은 메시지 ${summary.unread}개`}
        >
          <BubbleIcon size={18} color="#fff" />
          <span className="lock-round-value num">{summary.unread}</span>
        </span>
      </div>

      {!preview && <CapNotice pairIds={phone.pairIds} now={now} />}
      {notice ? (
        <button
          type="button"
          className="lock-notice"
          tabIndex={preview ? -1 : undefined}
          onClick={onUnlock}
          aria-label={`${notice.name}, ${notice.ago}: ${notice.text}${notice.more ? ` 외 ${notice.more}개` : ""}`}
        >
          <span className="lock-notice-card glass-widget">
            <span className="lock-notice-avatar">{notice.initial}</span>
            <span className="lock-notice-body">
              <span className="lock-notice-head">
                <span className="lock-notice-name">{notice.name}</span>
                <span className="lock-notice-ago">{notice.ago}</span>
              </span>
              <span className="lock-notice-text">{notice.text}</span>
            </span>
          </span>
          {notice.more > 0 && <span className="lock-notice-stack" />}
        </button>
      ) : (
        <span className="lock-spacer" />
      )}

      <button
        type="button"
        className="lock-open"
        tabIndex={preview ? -1 : undefined}
        onClick={onUnlock}
      >
        위로 밀어서 열기
      </button>
      <span className="homebar-line lock-homebar" aria-hidden="true" />
    </div>
  );
}
