import { analyzeModel, analyzeTalk } from "@app/ai";
import { useBackLayer } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import { errorKindOf } from "@core/ai";
import {
  estimateCost,
  type MergeMode,
  type ReadTalk,
  readTalk,
  splitParts,
  type TalkDraft,
} from "@core/talkImport";
import type { PhoneColors } from "@core/types";
import { useEffect, useMemo, useRef, useState } from "react";
import { COPY } from "../copy";
import { Segmented } from "./Fields";
import { type DraftRows, StepCheck, StepPut, StepResult, toRows } from "./ImportSteps";

const T = COPY.importTalk;

export interface PickedFile {
  id: string;
  name: string;
  size: number;
  talk: ReadTalk | null;
}

/** 고른 줄만 모은 초안 */
function picked(rows: DraftRows): TalkDraft {
  const on = (list: DraftRows[keyof DraftRows]) =>
    list.filter((r) => !r.off && r.text.trim()).map((r) => r.text.trim());
  return {
    relationship: on(rows.relationship),
    memory: on(rows.memory),
    personality: on(rows.character.filter((r) => r.kind !== "speech")),
    speech: on(rows.character.filter((r) => r.kind === "speech")),
  };
}

/**
 * 다른 곳 대화 가져오기 창 (시안 I1 모바일 아래 창 · I2 PC 가운데 창).
 * ① 넣기(파일·붙여넣기) → ② 확인(읽은 양·예상 비용·분석) → ③ 결과 초안(줄마다 고치기·빼기) → 페어에 넣기.
 * 창을 닫으면 분석도 멈춘다.
 */
export function ImportTalk({
  character,
  me,
  colors,
  onPut,
  onClose,
}: {
  character: string;
  me: string;
  /** 포인트 색으로 쓸 폰 색 */
  colors: PhoneColors;
  onPut: (draft: TalkDraft, mode: MergeMode) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [paste, setPaste] = useState("");
  const [run, setRun] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<DraftRows | null>(null);
  const [mode, setMode] = useState<MergeMode>("append");
  const abort = useRef<AbortController | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const close = useRef(onClose);
  close.current = () => {
    abort.current?.abort();
    onClose();
  };
  useBackLayer(true, () => close.current());
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      abort.current?.abort();
    };
  }, []);
  // 단계가 바뀌면 본문을 맨 위로
  // biome-ignore lint/correctness/useExhaustiveDependencies: 단계가 바뀔 때만
  useEffect(() => {
    ref.current?.querySelector(".it-body")?.scrollTo({ top: 0 });
  }, [step]);

  const talks = useMemo(() => {
    const list = files.map((f) => f.talk).filter((t): t is ReadTalk => t !== null);
    const pasted = readTalk(T.pasteSource, paste);
    return pasted ? [...list, pasted] : list;
  }, [files, paste]);
  const parts = useMemo(() => splitParts(talks, { character, me }), [talks, character, me]);
  const chars = talks.reduce((n, t) => n + t.chars, 0);
  const lines = talks.reduce((n, t) => n + t.lines.length, 0);
  const cost = estimateCost(analyzeModel(), chars, parts.length);

  const analyze = async () => {
    const ctrl = new AbortController();
    abort.current = ctrl;
    setError(null);
    setRun({ done: 0, total: parts.length });
    try {
      const draft = await analyzeTalk({
        parts,
        character,
        me,
        signal: ctrl.signal,
        onPart: (done) => setRun({ done, total: parts.length }),
      });
      if (ctrl.signal.aborted) return;
      setRows(toRows(draft));
      setStep(2);
    } catch (e) {
      if (!ctrl.signal.aborted) setError(T.errors[errorKindOf(e)]);
    } finally {
      if (abort.current === ctrl) abort.current = null;
      setRun(null);
    }
  };
  const stop = () => {
    abort.current?.abort();
    setRun(null);
  };

  const chosen = rows ? picked(rows) : null;
  const chosenCount = chosen ? Object.values(chosen).flat().length : 0;

  const back = () => {
    if (step === 0) return close.current();
    stop();
    setError(null);
    setStep(step - 1);
  };

  return (
    <>
      <div className="pf-sheet-veil mo-scrim" aria-hidden="true" onClick={() => close.current()} />
      <div
        ref={ref}
        className="it mo-sheet glass-dark"
        role="dialog"
        aria-modal="true"
        aria-label={T.entry}
        style={phoneColorVars(colors)}
      >
        <div className="it-head">
          <button type="button" className="it-head-side pf-press" onClick={back}>
            {step === 0 ? (
              T.cancel
            ) : (
              <>
                <Icon name="chevronLeft" size={18} stroke={2} />
                {T.prev}
              </>
            )}
          </button>
          <p className="it-title">{T.steps[step]}</p>
          <span className="it-head-side it-head-count num">{T.stepOf(step + 1)}</span>
        </div>
        <div className="it-bar" aria-hidden="true">
          {T.steps.map((s, i) => (
            <span key={s} data-on={i <= step} />
          ))}
        </div>

        <div className="it-body">
          {step === 0 && (
            <StepPut files={files} setFiles={setFiles} paste={paste} setPaste={setPaste} />
          )}
          {step === 1 && (
            <StepCheck
              sources={talks.length}
              lines={lines}
              chars={chars}
              parts={parts.length}
              cost={cost}
              run={run}
              error={error}
            />
          )}
          {step === 2 && rows && chosen && (
            <StepResult character={character} rows={rows} setRows={setRows} picked={chosen} />
          )}
        </div>

        <div className="it-foot">
          {step === 0 && (
            <button
              type="button"
              className="it-main pf-press"
              disabled={talks.length === 0}
              onClick={() => setStep(1)}
            >
              {T.next}
            </button>
          )}
          {step === 1 &&
            (run ? (
              <button type="button" className="it-main it-main--quiet pf-press" onClick={stop}>
                {T.stop}
              </button>
            ) : (
              <button
                type="button"
                className="it-main pf-press"
                disabled={parts.length === 0}
                onClick={analyze}
              >
                <Icon name="sparkle" size={18} stroke={1.8} />
                {T.analyze}
              </button>
            ))}
          {step === 2 && chosen && (
            <>
              <Segmented label={T.put} options={T.modes} value={mode} onPick={setMode} />
              <p className="it-mode-hint" data-tone={mode}>
                {T.modeHint[mode]}
              </p>
              <button
                type="button"
                className="it-main pf-press"
                disabled={chosenCount === 0}
                onClick={() => onPut(chosen, mode)}
              >
                {T.put}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
