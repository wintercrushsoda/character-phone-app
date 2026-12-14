import type { AnalyzeStep } from "@app/ai";
import { Icon } from "@app/ui";
import { costLabel, estimateSeconds, type TalkRange, timeLabel } from "@core/talkImport";
import { COPY } from "../copy";
import { Segmented } from "./Fields";
import { ImportSpend } from "./ImportSpend";

const T = COPY.importTalk;

/** 모델별 비용 비교 줄 하나 */
export interface CostChoice {
  model: string;
  label: string;
  cost: number | null;
  /** 1차 읽기 · 정리 내역. 바로 읽으면 read는 0 */
  split: { read: number; merge: number } | null;
  /** 원문을 이 모델이 바로 읽는지 */
  direct: boolean;
}

/** ② 확인: 읽은 양 · 읽을 범위 · 모델별 예상 비용 · 분석 진행 */
export function StepCheck({
  sources,
  lines,
  chars,
  removed,
  parts,
  range,
  suggested,
  ranges,
  onRange,
  choices,
  model,
  onModel,
  run,
  error,
}: {
  sources: number;
  lines: number;
  chars: number;
  /** 걸러 낸 글자 수 */
  removed: number;
  parts: number;
  range: TalkRange;
  /** 아주 길어서 범위를 줄여 권했는지 */
  suggested: boolean;
  /** 고를 수 있는 범위. 하나뿐이면 고르기를 숨긴다 */
  ranges: readonly TalkRange[];
  onRange: (r: TalkRange) => void;
  choices: CostChoice[];
  model: string;
  onModel: (m: string) => void;
  run: AnalyzeStep | null;
  error: string | null;
}) {
  const picked = choices.find((c) => c.model === model) ?? choices[0];
  return (
    <>
      <p className="it-label">{T.readTitle}</p>
      <div className="it-stats glass-widget">
        <Stat label={T.readFiles} value={sources.toLocaleString("ko-KR")} />
        <Stat label={T.readLines} value={lines ? lines.toLocaleString("ko-KR") : "—"} />
        <Stat label={T.readChars} value={chars.toLocaleString("ko-KR")} />
      </div>
      {removed > 0 && <p className="it-note">{T.removed(removed)}</p>}
      {ranges.length > 1 && (
        <>
          <p className="it-label">{T.rangeTitle}</p>
          <Segmented
            label={T.rangeTitle}
            value={String(range)}
            onPick={(v) => onRange(v === "all" ? "all" : Number(v))}
            options={ranges.map((r) => [String(r), T.rangeLabel(r)] as const)}
          />
          {suggested && <p className="it-note">{T.rangeSuggested}</p>}
        </>
      )}
      <ImportSpend dollars={picked?.cost ?? null} parts={parts} />
      <p className="it-label">{T.timeTitle}</p>
      <div className="it-cost glass-widget">
        <Icon name="clock" size={22} stroke={1.7} />
        <div>
          <p className="it-cost-num">{timeLabel(estimateSeconds(parts, !!picked?.direct))}</p>
          <p className="it-cost-sub">{T.timeBody}</p>
        </div>
      </div>
      {choices.length > 1 && (
        <>
          <p className="it-label">{T.modelTitle}</p>
          <div className="it-models glass-widget" role="radiogroup" aria-label={T.modelTitle}>
            {choices.map((c) => (
              // biome-ignore lint/a11y/useSemanticElements: 값이 붙은 줄은 input radio로 그리기 어려워 버튼에 radio 역할을 준다
              <button
                key={c.model}
                type="button"
                role="radio"
                aria-checked={c.model === picked?.model}
                className="it-model"
                onClick={() => onModel(c.model)}
              >
                <span className="it-model-dot" aria-hidden="true" />
                <span className="it-model-name">{c.label}</span>
                <span className="it-model-cost num">
                  {c.cost == null ? "—" : costLabel(c.cost).dollars}
                </span>
              </button>
            ))}
          </div>
          <p className="it-note">{T.modelHint}</p>
        </>
      )}
      {run && (
        <div className="it-run glass-widget" role="status">
          <p className="it-run-top">
            <span>{run.stage === "read" ? T.reading : T.drafting}</span>
            {run.stage === "read" && <span className="num">{T.progress(run.done, run.total)}</span>}
          </p>
          <div className="it-run-bar">
            <span
              style={{
                width: `${run.stage === "draft" ? 92 : (Math.max(run.done, 0.15) / run.total) * 85}%`,
              }}
            />
          </div>
          <p className="it-run-note">{T.progressNote}</p>
        </div>
      )}
      {error && (
        <p className="it-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="it-stat">
      <b className="num">{value}</b>
      <span>{label}</span>
    </div>
  );
}
