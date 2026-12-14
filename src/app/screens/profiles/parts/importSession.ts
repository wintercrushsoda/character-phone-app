import { type AnalyzeStep, analyzeTalk } from "@app/ai";
import { navigate, setBgJob } from "@app/state";
import { errorKindOf } from "@core/ai";
import { READ_AT_ONCE, type TalkRange } from "@core/talkImport";
import type { PairId } from "@core/types";
import { type SetStateAction, useEffect, useSyncExternalStore } from "react";
import { COPY } from "../copy";
import { type DraftRows, toRows } from "./ImportSteps";
import type { PickedFile } from "./ImportTalk";
import { loadImports, loadProgress, removeImport, saveImport, saveProgress } from "./importSaved";

const T = COPY.importTalk;

/**
 * 가져오기 창 하나의 상태 (시안 I3·I4). 창 컴포넌트 밖(이 파일)에 두어서, 창을 닫거나 다른 화면으로 가도
 * 분석이 계속되고 다시 열면 그대로 이어진다. 탭을 닫으면 IndexedDB에 남긴 것으로 다시 연다.
 * target: 어디에 넣을 가져오기인지 ("pair:<번호>", "new:<자리>")
 */
export interface ImportSession {
  target: string;
  /** 창을 연 화면 주소 (알약·배너를 누르면 이리로 돌아와 창을 연다) */
  href: string;
  /** 알림에 쓸 캐릭터 이름 */
  name: string;
  step: number;
  files: PickedFile[];
  paste: string;
  /** 사람이 고른 범위. null이면 길이에 따라 권하는 범위 */
  range: TalkRange | null;
  model: string;
  run: AnalyzeStep | null;
  error: string | null;
  rows: DraftRows | null;
  /** 창이 열리면 바로 이어서 분석한다 (멈춘 것을 이어 할 때) */
  resume: boolean;
}

/** 창이 닫힌 채 끝나거나 멈췄을 때 띄울 알림 */
export type ImportNotice = { kind: "done" | "stopped"; name: string; reason: string };

const sessions = new Map<string, ImportSession>();
const aborts = new Map<string, AbortController>();
/** 지금 창이 열려 있는 target */
const open = new Set<string>();
/** 화면이 열어 달라는 요청을 기다리는 target */
const wantOpen = new Set<string>();
const listeners = new Set<() => void>();
const noticeListeners = new Set<(n: ImportNotice) => void>();
const openListeners = new Set<() => void>();
/** 알약에 보일 target (마지막으로 시작한 것) */
let shown: string | null = null;

const here = () => `${location.pathname}${location.search}${location.hash}`;

const emit = () => {
  for (const l of listeners) l();
  publish();
};

const fresh = (target: string, model: string): ImportSession => ({
  target,
  href: here(),
  name: "",
  step: 0,
  files: [],
  paste: "",
  range: null,
  model,
  run: null,
  error: null,
  rows: null,
  resume: false,
});

export function patchSession(target: string, patch: (s: ImportSession) => Partial<ImportSession>) {
  const now = sessions.get(target);
  if (!now) return;
  sessions.set(target, { ...now, ...patch(now) });
  emit();
}

/** 창 하나가 쓰는 상태. 없으면 새로 만든다 */
export function useImportSession(target: string, model: string): ImportSession {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      let s = sessions.get(target);
      if (!s) {
        s = fresh(target, model);
        sessions.set(target, s);
      }
      return s;
    },
  );
}

/** useState와 같은 모양의 고치기 함수 */
export const setterOf =
  <K extends keyof ImportSession>(target: string, key: K) =>
  (v: SetStateAction<ImportSession[K]>) =>
    patchSession(target, (s) => ({
      [key]: typeof v === "function" ? (v as (p: ImportSession[K]) => ImportSession[K])(s[key]) : v,
    }));

/** 창이 열리고 닫힐 때. 닫을 때 넣은 것도 분석도 없으면 상태를 지운다 */
export function markOpen(target: string, on: boolean) {
  if (on) {
    open.add(target);
    // 끝났거나 멈춘 알약은 창을 열면 치운다
    if (shown === target && !aborts.has(target)) shown = null;
    patchSession(target, () => ({ href: here() }));
    return;
  }
  open.delete(target);
  const s = sessions.get(target);
  if (s && !s.run && !s.rows && s.step === 0 && !aborts.has(target)) sessions.delete(target);
  publish();
}

/** 넣기를 마쳤거나 그만둘 때 상태를 지운다 */
export function clearSession(target: string) {
  aborts.get(target)?.abort();
  aborts.delete(target);
  sessions.delete(target);
  void removeImport(target);
  if (shown === target) shown = null;
  emit();
}

const pairOf = (target: string) =>
  target.startsWith("pair:") ? (target.slice(5) as PairId) : null;

/** 분석 시작. 창을 닫아도 멈추지 않는다 (멈추기는 stopAnalysis) */
export async function startAnalysis(
  target: string,
  opts: { parts: readonly string[]; character: string; me: string; model: string },
) {
  if (aborts.has(target)) return;
  const ctrl = new AbortController();
  aborts.set(target, ctrl);
  shown = target;
  patchSession(target, () => ({ error: null, name: opts.character, resume: false }));
  const s = sessions.get(target);
  if (s)
    void saveImport({
      target,
      href: s.href,
      name: opts.character,
      files: s.files,
      paste: s.paste,
      range: s.range,
      model: s.model,
    });
  try {
    const draft = await analyzeTalk({
      ...opts,
      pairId: pairOf(target),
      signal: ctrl.signal,
      onStep: (run) => {
        saveProgress(target, { done: run.done, total: run.total });
        patchSession(target, () => ({ run }));
      },
    });
    if (ctrl.signal.aborted) return;
    void removeImport(target);
    aborts.delete(target);
    patchSession(target, () => ({ rows: toRows(draft), step: 2, run: null }));
    if (!open.has(target)) notify({ kind: "done", name: opts.character, reason: "" });
  } catch (e) {
    if (ctrl.signal.aborted) return;
    const reason = T.errors[errorKindOf(e)];
    const run = sessions.get(target)?.run ?? null;
    aborts.delete(target);
    patchSession(target, () => ({ error: reason, run: null }));
    if (!open.has(target))
      notify({ kind: "stopped", name: opts.character, reason: T.bgStopped(reason, run) });
  } finally {
    if (aborts.get(target) === ctrl) aborts.delete(target);
    emit();
  }
}

/** 그만두기: 분석을 멈추고 남긴 것도 지운다 (읽은 메모는 보관함에 남아 다음에 다시 쓴다) */
export function stopAnalysis(target: string) {
  aborts.get(target)?.abort();
  aborts.delete(target);
  void removeImport(target);
  if (shown === target) shown = null;
  patchSession(target, () => ({ run: null }));
}

/** 알약·배너 상태를 올린다 */
function publish() {
  const s = shown ? sessions.get(shown) : undefined;
  if (!shown || !s) return setBgJob(null);
  const target = shown;
  const running = aborts.has(target);
  const saved = loadProgress(target);
  const left = s.run
    ? s.run.stage === "draft"
      ? 40
      : Math.ceil((s.run.total - s.run.done) / READ_AT_ONCE) * 30 + 40
    : null;
  setBgJob(
    {
      state: running ? "run" : s.rows ? "done" : "stopped",
      done: s.run?.done ?? saved?.done ?? 0,
      total: s.run?.total ?? saved?.total ?? 0,
      secondsLeft: left,
      name: s.name,
      reason: s.error ?? "",
      hidden: open.has(target),
    },
    () => openSession(target),
  );
}

/** 알약·배너를 눌렀을 때: 그 화면으로 가서 창을 연다. 멈춘 것은 이어서 분석한다 */
export function openSession(target: string) {
  const s = sessions.get(target);
  if (!s) return;
  if (!s.rows && !aborts.has(target)) patchSession(target, () => ({ step: 1, resume: true }));
  wantOpen.add(target);
  if (here() !== s.href) navigate(s.href);
  for (const l of openListeners) l();
}

/** 화면 쪽: 열어 달라는 요청이 오면 창을 연다 (화면이 새로 열릴 때 남은 요청도 본다) */
export function useOpenRequest(target: string, openWindow: () => void) {
  useEffect(() => {
    const check = () => {
      if (!wantOpen.has(target)) return;
      wantOpen.delete(target);
      openWindow();
    };
    check();
    openListeners.add(check);
    return () => {
      openListeners.delete(check);
    };
  }, [target, openWindow]);
}

function notify(n: ImportNotice) {
  for (const l of noticeListeners) l(n);
}

/** 창 밖에서 끝남·멈춤을 듣는다 */
export function onImportNotice(l: (n: ImportNotice) => void) {
  noticeListeners.add(l);
  return () => {
    noticeListeners.delete(l);
  };
}

let restored = false;

/** 앱이 켜질 때 한 번: 탭을 닫아 멈춘 가져오기를 되살려 "멈춤 · 이어 하기" 알약으로 보여 준다 */
export async function restoreImports() {
  if (restored) return;
  restored = true;
  const saved = await loadImports();
  for (const r of saved) {
    if (sessions.has(r.target)) continue;
    sessions.set(r.target, {
      ...fresh(r.target, r.model),
      ...r,
      step: 1,
      error: T.tabClosed(loadProgress(r.target)),
    });
    shown = r.target;
  }
  if (saved.length) emit();
}
