import { analyzeModels } from "@app/ai";
import { useBackLayer } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import { PROVIDERS } from "@core/ai";
import {
  estimateCost,
  estimateCostSplit,
  findCharacterName,
  limitTalks,
  lineCount,
  type MergeMode,
  type ReadTalk,
  readsDirect,
  readTalk,
  SUGGESTED_RANGE,
  splitParts,
  suggestRange,
  type TalkDraft,
  type TalkRange,
} from "@core/talkImport";
import type { PhoneColors } from "@core/types";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { COPY } from "../copy";
import { Segmented } from "./Fields";
import { type CostChoice, StepCheck } from "./ImportCheck";
import { type DraftRows, StepPut, StepResult } from "./ImportSteps";
import {
  clearSession,
  markOpen,
  setterOf,
  startAnalysis,
  stopAnalysis,
  useImportSession,
} from "./importSession";

const T = COPY.importTalk;
/** 고를 수 있는 범위 (말 수가 이보다 많을 때만 보인다) */
const RANGES = [SUGGESTED_RANGE, 500, 200] as const;

export interface PickedFile {
  id: string;
  name: string;
  size: number;
  talk: ReadTalk | null;
}

/** 고른 줄만 모은 초안 */
export function pickedOf(rows: DraftRows): TalkDraft {
  const on = (list: DraftRows[keyof DraftRows]) =>
    list.filter((r) => !r.off && r.text.trim()).map((r) => r.text.trim());
  return {
    relationship: on(rows.relationship),
    memory: on(rows.memory),
    personality: on(rows.character.filter((r) => r.kind !== "speech")),
    speech: on(rows.character.filter((r) => r.kind === "speech")),
  };
}

/** 대화 파일로 시작하기(N1·N2)일 때 창이 더 받는 것 */
export interface NewPairMode {
  /** 찾은 캐릭터 이름을 알려 준다 (이름 칸은 창 바깥이 가진다) */
  onFoundName: (name: string, from: "title" | "speaker" | "") => void;
  /** ③ 맨 위 묶음(새 캐릭터·나) */
  top: (
    rows: DraftRows,
    setRows: React.Dispatch<React.SetStateAction<DraftRows | null>>,
  ) => ReactNode;
  /** 단추 자리 (만들기 단추) */
  foot: (picked: TalkDraft) => ReactNode;
  /** 다 만든 뒤 화면. 있으면 단계 대신 이것만 보인다 */
  done: ReactNode | null;
}

/**
 * 다른 곳 대화 가져오기 창 (시안 I1 모바일 아래 창 · I2 PC 가운데 창).
 * ① 넣기(파일·붙여넣기) → ② 확인(범위·모델별 예상 비용·분석) → ③ 결과 초안(줄마다 고치기·빼기) → 페어에 넣기.
 * newPair가 있으면 대화 파일로 시작하기(N1·N2): 설명·제목·맨 위 묶음·단추가 바뀐다.
 * 창을 닫으면 분석도 멈춘다.
 */
export function ImportTalk({
  target,
  character,
  me,
  colors,
  onPut,
  onClose,
  newPair,
}: {
  /** 어디에 넣을 가져오기인지. 같은 target이면 창을 다시 열어도 이어진다 */
  target: string;
  /** 캐릭터 이름. 비어 있으면 파일에서 찾은 이름을 쓴다 */
  character: string;
  me: string;
  /** 포인트 색으로 쓸 폰 색 */
  colors: PhoneColors;
  onPut?: (draft: TalkDraft, mode: MergeMode) => void;
  onClose: () => void;
  newPair?: NewPairMode;
}) {
  // 창 밖에 두는 상태: 창을 닫거나 다른 화면에 가도 분석이 이어진다
  const session = useImportSession(target, analyzeModels().model);
  const { step, files, paste, model, run, error, rows } = session;
  const rangePicked = session.range;
  const setStep = setterOf(target, "step");
  const setFiles = setterOf(target, "files");
  const setPaste = setterOf(target, "paste");
  const setRange = setterOf(target, "range");
  const setModel = setterOf(target, "model");
  const setError = setterOf(target, "error");
  const setRows = setterOf(target, "rows");
  const [mode, setMode] = useState<MergeMode>("append");
  const ref = useRef<HTMLDivElement>(null);

  const close = useRef(onClose);
  close.current = onClose;
  useBackLayer(true, () => close.current());
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    window.addEventListener("keydown", key);
    markOpen(target, true);
    return () => {
      window.removeEventListener("keydown", key);
      markOpen(target, false);
    };
  }, [target]);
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
  const found = useMemo(() => findCharacterName(talks), [talks]);
  const onFound = useRef(newPair?.onFoundName);
  onFound.current = newPair?.onFoundName;
  useEffect(() => onFound.current?.(found.name, found.from), [found.name, found.from]);

  const name = character || found.name || T.someone;
  const allLines = lineCount(talks);
  const ranges: TalkRange[] = ["all", ...RANGES.filter((n) => n < allLines)];
  const range = rangePicked ?? suggestRange(allLines);
  const chosen = useMemo(() => limitTalks(talks, range), [talks, range]);
  const parts = useMemo(() => splitParts(chosen, { character: name, me }), [chosen, name, me]);
  const rawChars = chosen.reduce((n, t) => n + t.chars, 0);
  const chars = parts.reduce((n, p) => n + p.length, 0);

  const models = analyzeModels();
  const choices: CostChoice[] =
    models.provider === "claude"
      ? PROVIDERS.claude.models.map((m) => ({
          model: m.id,
          label: m.label,
          cost: estimateCost(m.id, chars, parts.length, models.reader),
          split: estimateCostSplit(m.id, chars, parts.length, models.reader),
          direct: readsDirect(m.id, parts.length, models.reader),
        }))
      : [
          {
            model: models.model,
            label: models.model,
            cost: null,
            split: null,
            direct: parts.length === 1,
          },
        ];

  const analyze = () => startAnalysis(target, { parts, character: name, me, model });
  // 알약·배너의 "이어 하기"로 열렸으면 바로 이어서 읽는다 (읽은 묶음은 건너뛴다)
  const resume = session.resume && step === 1 && parts.length > 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: 이어 하기 표시가 생길 때만
  useEffect(() => {
    if (resume) void analyze();
  }, [resume]);
  const stop = () => stopAnalysis(target);

  const picked = rows ? pickedOf(rows) : null;
  const pickedCount = picked ? Object.values(picked).flat().length : 0;
  const titles = newPair ? [T.steps[0], T.steps[1], T.stepNew] : [...T.steps];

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
        aria-label={newPair ? T.startFile : T.entry}
        style={phoneColorVars(colors)}
      >
        {newPair?.done ? (
          <div className="it-body it-body--done">{newPair.done}</div>
        ) : (
          <>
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
              <p className="it-title">{titles[step]}</p>
              <span className="it-head-side it-head-count num">{T.stepOf(step + 1)}</span>
            </div>
            <div className="it-bar" aria-hidden="true">
              {titles.map((s, i) => (
                <span key={s} data-on={i <= step} />
              ))}
            </div>

            <div className="it-body">
              {step === 0 && (
                <StepPut
                  files={files}
                  setFiles={setFiles}
                  paste={paste}
                  setPaste={setPaste}
                  intro={newPair ? T.introNew : T.intro}
                  afterFiles={
                    newPair &&
                    talks.length > 0 && (
                      <p className="it-found" data-found={!!found.name}>
                        {found.name && found.from
                          ? T.nameFound(found.name, found.from)
                          : T.nameMissing}
                      </p>
                    )
                  }
                />
              )}
              {step === 1 && (
                <StepCheck
                  sources={talks.length}
                  lines={lineCount(chosen)}
                  chars={chars}
                  removed={Math.max(0, rawChars - chars)}
                  parts={parts.length}
                  range={range}
                  suggested={rangePicked === null && range !== "all"}
                  ranges={ranges}
                  onRange={setRange}
                  choices={choices}
                  model={model}
                  onModel={setModel}
                  run={run}
                  error={error}
                />
              )}
              {step === 2 && rows && picked && (
                <StepResult
                  character={name}
                  rows={rows}
                  setRows={setRows}
                  picked={picked}
                  top={newPair?.top(rows, setRows)}
                />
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
                  <>
                    <button
                      type="button"
                      className="it-main pf-press"
                      onClick={() => close.current()}
                    >
                      {T.background}
                    </button>
                    <button type="button" className="st-done-link pf-press" onClick={stop}>
                      {T.stop}
                    </button>
                  </>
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
              {step === 2 &&
                picked &&
                (newPair ? (
                  newPair.foot(picked)
                ) : (
                  <>
                    <Segmented label={T.put} options={T.modes} value={mode} onPick={setMode} />
                    <p className="it-mode-hint" data-tone={mode}>
                      {T.modeHint[mode]}
                    </p>
                    <button
                      type="button"
                      className="it-main pf-press"
                      disabled={pickedCount === 0}
                      onClick={() => {
                        onPut?.(picked, mode);
                        clearSession(target);
                      }}
                    >
                      {T.put}
                    </button>
                  </>
                ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
