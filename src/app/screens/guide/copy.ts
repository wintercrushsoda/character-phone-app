import { withAnd, withSubject } from "@core/summary";
import type { InitiativeLevel } from "@core/types";

/** 처음 쓰는 사람 길잡이 글귀 전부 (시안 W1·W2). 문구를 고칠 때는 이 파일만 고친다 */
export const GUIDE_COPY = {
  prev: "이전",
  later: "나중에",
  stepOf: (n: number) => `${n} / 5`,
  progress: (n: number) => `5단계 중 ${n}단계`,
  next: "다음",
  allDone: "다 했어요",
  start: (name: string) => (name ? `${withAnd(name)} 대화 시작하기` : "대화 시작하기"),
  skip: "이 단계 건너뛰기",
  steps: {
    1: ["AI 키 넣기", "답장을 만들 AI의 키예요. 붙여넣으면 바로 확인해요."],
    2: ["첫 캐릭터 만들기", "다른 앱 대화가 있으면 파일 하나로 캐릭터와 페어를 한 번에 만들어요."],
    3: [
      "먼저 톡 고르기",
      (name: string) =>
        `${withSubject(name)} 먼저 말을 거는 횟수예요. 나중에 페어 편집에서 바꿔요.`,
    ],
    4: ["알림과 홈 화면", "앱을 닫아도 톡을 받고, 앱처럼 바로 열 수 있게 해요."],
    5: ["준비 끝!", (name: string) => `이제 ${withAnd(name)} 대화를 시작해요.`],
  },
  charReady: "준비됐어요. 다음으로 넘어가요.",
  // ① AI 키
  keyNote: "키는 이 기기(또는 내 서버)에만 저장해요. 모델은 기본값으로 시작하고 설정에서 바꿔요.",
  // ② 첫 캐릭터
  madeFile: (lines: number) => `대화 파일로 만들었어요 · 이야기 ${lines}줄`,
  madeManual: "새 페어 화면에서 직접 만들었어요",
  madeBefore: "이미 만들어 둔 페어예요",
  redo: "다시 하기",
  /** 폰이 하나도 없을 때 파일로 만든 페어를 담을 새 폰 이름 */
  newPhone: "내 폰",
  // ③ 먼저 톡
  levels: [
    ["off", "끔"],
    ["rare", "가끔"],
    ["normal", "보통"],
    ["often", "자주"],
  ] as const satisfies readonly (readonly [InitiativeLevel, string])[],
  levelLabel: "먼저 톡",
  example: {
    off: (name: string) => `${withSubject(name)} 먼저 연락하지 않아요.`,
    rare: () => `"생각나서 연락했어." 가끔 먼저 연락해요.`,
    normal: () => `"점심은 먹었어?" 하루에 몇 번 먼저 연락해요.`,
    often: () => `"뭐 해? 심심해." 자주 먼저 연락해요.`,
  } satisfies Record<InitiativeLevel, (name: string) => string>,
  quiet: "방해 금지 시간",
  quietValue: "새벽 1시 ~ 아침 8시",
  talkNote: "자주 올수록 AI 사용량이 늘어요. 하루 한도(페어 20번 · 전체 100번)는 설정에서 바꿔요.",
  noPair: "먼저 만든 페어가 없어요. 페어를 만들면 페어 편집에서 고를 수 있어요.",
  // ④ 알림·홈 화면
  pushTitle: "알림 받기",
  pushBody: (name: string) => `앱을 닫아도 ${name}의 먼저 톡이 알림으로 와요.`,
  pushOn: "알림 켜기",
  pushDone: "이 기기로 알림이 와요",
  pushBlocked: "알림이 막혀 있어요. 브라우저 설정에서 풀 수 있어요.",
  homeTitle: "홈 화면에 두기",
  homeBody: "홈 화면에 앱 아이콘이 생겨서 주소창 없이 바로 열려요.",
  homeBodyIos:
    'Safari 아래 공유 단추 → "홈 화면에 추가"를 누르면 돼요. 아이폰은 이렇게 해야 알림도 와요.',
  homeOn: "홈 화면에 추가",
  homeIos: "방법 크게 보기",
  homeDone: "홈 화면에 들어갔어요",
  quickNote: "알림과 홈 화면 설치는 내 서버 버전에서 쓸 수 있어요. 바로 넘어가도 돼요.",
  iosSheetTitle: "홈 화면에 추가하기",
  iosAdded: "추가했어요",
  close: "닫기",
  // ⑤ 준비 끝
  rows: { 1: "AI 키", 2: "첫 캐릭터", 3: "먼저 톡", 4: "알림 · 홈 화면" },
  skippedDo: "건너뜀 · 지금 하기",
  doneAria: "했어요",
  endNote: '건너뛴 단계는 폰 관리 → 설정 → "길잡이 다시 열기"에서 이어서 할 수 있어요.',
  // 폰 관리 알약
  pill: (n: number) => `길잡이 ${n} / 5까지 했어요`,
  pillGo: "이어서 하기",
  pillClose: "길잡이 알림 닫기",
  // 설정
  reopen: "길잡이 다시 열기",
} as const;
