import { Icon } from "@app/ui";
import { summaryRows, type WorkStep } from "@core/guide";
import { GUIDE_COPY as C } from "../copy";
import type { GuideView } from "../useGuideView";
import { PairFaces } from "./Pair";

/** ⑤ 준비 끝: 두 얼굴 + 한 일 목록. 건너뛴 것은 "건너뜀 · 지금 하기"(누르면 그 단계로) */
export function StepDone({ view: v, onGo }: { view: GuideView; onGo: (n: WorkStep) => void }) {
  return (
    <>
      <div className="gd-done-faces">
        <PairFaces view={v} size={64} />
      </div>
      <ul className="gd-list st-glass">
        {summaryRows(v.done).map((r) => (
          <li key={r.step}>
            {r.done ? (
              <div className="gd-list-row">
                <span className="gd-mark" data-done="true" role="img" aria-label={C.doneAria}>
                  <Icon name="check" size={14} stroke={2.6} />
                </span>
                <span className="gd-list-label">{C.rows[r.step]}</span>
              </div>
            ) : (
              <button type="button" className="gd-list-row tap" onClick={() => onGo(r.step)}>
                <span className="gd-mark" aria-hidden="true" />
                <span className="gd-list-label">{C.rows[r.step]}</span>
                <span className="gd-list-go">{C.skippedDo}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="st-hint">{C.endNote}</p>
    </>
  );
}
