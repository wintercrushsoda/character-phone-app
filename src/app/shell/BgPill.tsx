import { openBgJob, useBgJob } from "@app/state";
import { BG_PILL as T } from "./copy";

/**
 * 뒤에서 도는 가져오기의 진행 알약 (시안 I3·I4). 검은 알약, 진행은 포인트 색 고리.
 * compact: 폰 안 상태바 가운데(높이 34, "12/49"만). 아니면 폰 밖 위쪽 가운데(높이 40, 긴 글).
 * 누르면 가져오기 창이 그 자리로 다시 열린다.
 */
export function BgPill({ compact = false }: { compact?: boolean }) {
  const job = useBgJob();
  if (!job || job.hidden) return null;
  const pct = job.total ? job.done / job.total : 0;
  const text =
    job.state === "done"
      ? T.done
      : job.state === "stopped"
        ? T.stopped
        : compact
          ? `${job.done}/${job.total}`
          : `${T.reading(job.done, job.total)}${job.secondsLeft == null ? "" : ` · ${T.left(job.secondsLeft)}`}`;
  return (
    <button
      type="button"
      className={`bg-pill num${compact ? " bg-pill--compact" : ""}`}
      data-state={job.state}
      aria-label={`${T.label(job.name)}: ${text}`}
      onClick={openBgJob}
    >
      <span className="bg-pill-mark" aria-hidden="true">
        {job.state === "run" ? (
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
            <circle cx="10" cy="10" r="8" className="bg-pill-track" />
            <circle
              cx="10"
              cy="10"
              r="8"
              className="bg-pill-ring"
              pathLength={100}
              strokeDasharray={`${Math.max(4, pct * 100)} 100`}
            />
          </svg>
        ) : job.state === "done" ? (
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
            <circle cx="10" cy="10" r="9" />
            <path d="M6 10.5l2.6 2.6L14 7.5" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
            <circle cx="10" cy="10" r="9" />
            <path d="M8 6.5v7M12 6.5v7" />
          </svg>
        )}
      </span>
      <span>{text}</span>
    </button>
  );
}
