/**
 * 처음 쓰는 사람 길잡이 (시안 W1·W2) 계산. 화면·저장 없이 값만 다룬다.
 * 다섯 단계: ① AI 키 → ② 첫 캐릭터 → ③ 먼저 톡 → ④ 알림·홈 화면 → ⑤ 준비 끝.
 */

export type GuideStep = 1 | 2 | 3 | 4 | 5;

/** 일을 하는 단계 (⑤ 준비 끝은 목록만 보여 준다) */
export type WorkStep = 1 | 2 | 3 | 4;

export const WORK_STEPS: readonly WorkStep[] = [1, 2, 3, 4];

/**
 * - never: 한 번도 시작하지 않음 (예전부터 쓰던 기기). 알약도 띄우지 않는다
 * - open: 길잡이 화면을 보는 중
 * - closed: "나중에"로 닫음. 폰 관리에 이어서 하기 알약
 * - dismissed: 알약의 ×로 닫음. 설정의 "길잡이 다시 열기"로만 연다
 * - finished: 끝까지 함
 */
export type GuideStatus = "never" | "open" | "closed" | "dismissed" | "finished";

/** ② 첫 캐릭터에서 만든 페어 */
export interface GuidePair {
  pairId: string;
  /** file: 대화 파일로 시작 · manual: 직접 고르고 쓰기 */
  how: "file" | "manual";
  /** 대화 파일로 넣은 이야기 줄 수 */
  storyLines: number;
}

export interface GuideState {
  status: GuideStatus;
  step: GuideStep;
  /** 건너뛴 단계 */
  skipped: WorkStep[];
  pair: GuidePair | null;
  /** ③ 먼저 톡에서 "다음"을 눌렀는지 */
  talkSet: boolean;
  /** ④ 아이폰에서 "추가했어요"를 눌렀는지 (아이폰은 설치됐는지 알 길이 없다) */
  homeSaid: boolean;
  /** ② "다시 하기"를 눌러서, 이미 있는 페어가 있어도 새로 만들 때까지 안 한 것으로 본다 */
  redoChar: boolean;
}

export const FRESH_GUIDE: GuideState = {
  status: "never",
  step: 1,
  skipped: [],
  pair: null,
  talkSet: false,
  homeSaid: false,
  redoChar: false,
};

/** 각 단계가 끝났는지 알려 주는 바깥 값 */
export interface GuideFacts {
  /** 지금 고른 AI 회사에 키가 있음 */
  keySet: boolean;
  /** ②에서 만든 페어가 아직 있거나, 길잡이 밖에서 이미 만든 페어가 있음 */
  pairAlive: boolean;
  /** 알림이 켜졌거나, 이 기기에서는 받을 수 없음 (아이폰 Safari·바로 쓰기 등 카드를 숨기는 경우) */
  pushOk: boolean;
  /** 홈 화면에 설치됐거나, 설치할 수 없는 기기 */
  homeOk: boolean;
}

/** 단계마다 끝났는지 */
export function doneSteps(s: GuideState, f: GuideFacts): Record<WorkStep, boolean> {
  return {
    1: f.keySet,
    2: f.pairAlive,
    3: s.talkSet,
    4: f.pushOk && (f.homeOk || s.homeSaid),
  };
}

/** "다음"을 누를 수 있는지. ①·②는 그 단계가 끝나야 켜진다 */
export function canGoNext(step: GuideStep, done: Record<WorkStep, boolean>): boolean {
  if (step === 1) return done[1];
  if (step === 2) return done[2];
  return true;
}

/** 진행 막대 5칸의 색: 지금·지난 단계는 accent, 건너뛴 지난 단계는 skipped, 앞 단계는 track */
export type BarTone = "accent" | "skipped" | "track";

export function barTones(s: GuideState): BarTone[] {
  return ([1, 2, 3, 4, 5] as const).map((n) => {
    if (n === s.step) return "accent";
    if (n > s.step) return "track";
    return n !== 5 && s.skipped.includes(n) ? "skipped" : "accent";
  });
}

const without = (list: readonly WorkStep[], n: GuideStep) => list.filter((x) => x !== n);

/** "다음": 이 단계를 했다고 보고 넘어간다 */
export function goNext(s: GuideState): GuideState {
  if (s.step === 5) return s;
  return {
    ...s,
    talkSet: s.step === 3 ? true : s.talkSet,
    skipped: without(s.skipped, s.step),
    step: (s.step + 1) as GuideStep,
  };
}

/** "이 단계 건너뛰기" */
export function skipStep(s: GuideState): GuideState {
  if (s.step === 5) return s;
  const step = s.step as WorkStep;
  return {
    ...s,
    skipped: s.skipped.includes(step) ? s.skipped : [...s.skipped, step],
    step: (s.step + 1) as GuideStep,
  };
}

/** ‹ 이전 */
export function goBackStep(s: GuideState): GuideState {
  if (s.step <= 1 || s.step === 5) return s;
  return { ...s, step: (s.step - 1) as GuideStep };
}

/** 준비 끝의 "지금 하기": 그 단계로 간다 */
export function goToStep(s: GuideState, n: GuideStep): GuideState {
  return { ...s, step: n, status: "open" };
}

/** 길잡이를 처음 연다 (내 서버 기기 등록 직후 · 바로 쓰기 처음 열 때) */
/** ② "다시 하기": 만든 페어를 잊고, 새로 만들 때까지 ②를 안 한 것으로 본다 */
export function redoCharacter(s: GuideState): GuideState {
  return { ...s, pair: null, redoChar: true };
}

/** ②에서 페어를 만들었다 */
export function tookPair(s: GuideState, pair: GuidePair): GuideState {
  return { ...s, status: "open", pair, redoChar: false };
}

export function startGuide(): GuideState {
  return { ...FRESH_GUIDE, status: "open" };
}

/**
 * 다시 연다 (알약의 "이어서 하기"·설정의 "길잡이 다시 열기").
 * 닫았던 자리에서 이어 가고, 끝낸 뒤라면 아직 안 한 첫 단계부터 (다 했으면 준비 끝).
 */
export function reopenGuide(s: GuideState, done: Record<WorkStep, boolean>): GuideState {
  if (s.status === "closed" || s.status === "open") return { ...s, status: "open" };
  const first = WORK_STEPS.find((n) => !done[n]);
  return { ...s, status: "open", step: first ?? 5 };
}

/** 폰 관리 알약에 보일 "N / 5까지 했어요"의 N: 닫을 때 보던 단계 */
export function pillStep(s: GuideState): number | null {
  return s.status === "closed" ? s.step : null;
}

/** 준비 끝 목록 한 줄 */
export interface SummaryRow {
  step: WorkStep;
  done: boolean;
}

export function summaryRows(done: Record<WorkStep, boolean>): SummaryRow[] {
  return WORK_STEPS.map((step) => ({ step, done: done[step] }));
}
