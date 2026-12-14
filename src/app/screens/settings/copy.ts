import type { ThemeMode } from "@app/theme";
import type { AiErrorKind, Depth, ProviderId } from "@core/ai";

/**
 * 설정 화면 글귀 전부 (시안 G1, 테마는 T7). 문구를 고칠 때는 이 파일만 고친다.
 */
export const COPY = {
  back: "뒤로",
  title: "앱 설정",
  /** 범위 알약과 폰 설정 가는 길 (시안 S3) */
  scope: "모든 폰에 똑같이 적용",
  way: {
    title: "폰마다 다른 설정은 폰 안에서",
    body: "배경 · 잠금 · 알림음 · 담긴 페어",
    go: (name: string) => `${name} 설정 열기 ›`,
  },
  /** 먼저 톡 하루 한도 (I-07, 시안 F1·F2) */
  limits: {
    title: "먼저 톡 하루 한도",
    used: "오늘 보낸 먼저 톡",
    usedOf: (used: number, cap: number) => `${used} / ${cap}회`,
    usedNoCap: (used: number) => `${used}회 · 한도 없음`,
    keep: "한도 지키기",
    perPair: "페어 하나당",
    total: "모두 합쳐서",
    times: (n: number) => `${n}회`,
    less: (what: string) => `${what} 줄이기`,
    more: (what: string) => `${what} 늘리기`,
    hint: "한도에 닿으면 그날은 먼저 톡만 쉬어요. 내가 보내는 대화는 그대로예요. 자정에 다시 세요.",
    hintOff: "한도가 꺼져 있어요. 먼저 톡이 횟수 제한 없이 와요.",
    askTitle: "한도를 끌까요?",
    askBody: "먼저 톡이 횟수 제한 없이 와요. AI 사용량과 비용이 크게 늘 수 있어요.",
    cancel: "취소",
    off: "끄기",
  },
  /** AI 사용량 · 비용 한도 (시안 C1·C2) */
  usage: {
    row: "AI 사용량 · 한도",
    rowSub: (money: string, won: string) => `이번 달 ${money} · ${won}`,
    rowSubTokens: (tokens: string) => `이번 달 ${tokens}`,
    rowFoot: "대화 화면에는 비용을 보여 주지 않아요. 여기에서만 봐요.",
    title: "AI 사용량",
    period: "기간",
    periods: [
      ["day", "오늘"],
      ["month", "이번 달"],
    ] as const,
    paid: (won: string) => `${won} · 내 AI 키로 나간 돈`,
    tokensOnly: "Gemini는 가격을 몰라서 토큰 수만 보여요",
    ofLimit: (when: string, cap: string, pct: number) => `${when} 한도 ${cap} 중 ${pct}%`,
    when: { day: "오늘", month: "이번 달" },
    perTurn: "답장 1번에 평균",
    perTurnNone: "아직 없어요",
    where: "어디에 썼나",
    kinds: { reply: "답장", firstTalk: "먼저 톡", other: "요약·가져오기" },
    model: (names: string) => `모델: ${names}`,
    noModel: "아직 쓴 적 없어요",
    byPair: "페어별 (이번 달)",
    pairName: (character: string, me: string) => `${character} × ${me}`,
    noPair: "페어 밖 (가져오기 등)",
    turns: (n: number) => `${n.toLocaleString("ko-KR")}턴`,
    emptyPairs: "이번 달에는 아직 쓴 기록이 없어요",
    limit: "한도",
    limitOn: "비용 한도",
    basis: "기준",
    bases: [
      ["day", "하루"],
      ["month", "한 달"],
    ] as const,
    amount: "금액 (달러)",
    amountTokens: "토큰 수",
    less: "줄이기",
    more: "늘리기",
    atLimit: "닿으면",
    acts: [
      ["warn", "알림만"],
      ["stop", "멈추기"],
    ] as const,
    actHint: {
      warn: "80%와 100%에서 한 번씩 알려 주고, 대화는 그대로 이어져요.",
      stop: "100%가 되면 AI 답장과 먼저 톡을 멈춰요. 내가 보내는 말은 저장돼요. 80%에서 미리 알려 줘요.",
    },
    firstTalk: "먼저 톡 하루 한도",
    firstTalkValue: (on: boolean, perPair: number, total: number) =>
      on ? `페어 ${perPair} · 전체 ${total}` : "끔",
    foot: "이 기기에서 센 값이라 실제 청구와 조금 다를 수 있어요. 원은 어림값이에요.",
    footTokens:
      "Gemini는 내 키의 가격표를 몰라서 토큰 수로만 세요. 실제 청구와 조금 다를 수 있어요.",
  },
  /** 관리: 버전·새 버전 알림(D-08) · 진단 정보 복사(D-07) · 기본값으로 되돌리기(D-09) */
  manage: {
    title: "관리",
    backup: "백업 · 내보내기",
    version: "새 버전 확인",
    check: "확인",
    newVersion: "새 버전이 있어요",
    update: "새로 고침",
    checking: "확인 중",
    latest: "지금이 최신 버전이에요",
    diag: "진단 정보 복사",
    copy: "복사",
    copied: "진단 정보를 복사했어요. 키는 들어 있지 않아요",
    copyFailed: "복사하지 못했어요. 다시 눌러 주세요",
    reset: "기본값으로 되돌리기",
    foot: "문제가 생기면 진단 정보를 복사해 문의할 때 붙여 넣어 주세요. 버전·연결 상태·마지막 오류만 담기고 API 키는 담기지 않아요.",
    askTitle: "설정을 기본값으로 되돌릴까요?",
    askBody:
      "이 기기의 화면 테마, AI 모델·생각 깊이, 먼저 톡 하루 한도, 메뉴 순서가 처음으로 돌아가요. 캐릭터·대화·사진과 AI 키는 그대로예요.",
    cancel: "취소",
    doReset: "되돌리기",
    done: "기본값으로 되돌렸어요",
  },
  /** 화면 테마 (T7) */
  screen: "앱 밝기",
  themeLabel: "앱 밝기",
  themes: [
    ["auto", "자동"],
    ["light", "밝게"],
    ["dark", "어둡게"],
  ] as const satisfies readonly (readonly [ThemeMode, string])[],
  themeNote: "폰 밖 화면(폰 목록·설정)의 밝기예요. 폰 안 색은 폰 설정의 테마가 정해요.",
  ai: "AI",
  lead: "답장을 만들 AI를 고르고 키를 넣어요.",
  provider: "AI 회사",
  keyLabel: (name: string) => `${name} API 키`,
  keyEmpty: "키를 붙여넣어 주세요",
  keyInput: "키를 여기에 붙여넣어 주세요",
  paste: "붙여넣기",
  change: "바꾸기",
  confirm: "확인",
  getKey: {
    claude: "Anthropic에서 키 받기",
    gemini: "Google AI Studio에서 키 받기",
  } satisfies Record<ProviderId, string>,
  checking: "연결 확인 중",
  connected: "연결됐어요",
  /** 키 확인이 안 됐을 때. 저장해 둔 키는 그대로 둔다 */
  checkFailed: (kind: AiErrorKind) =>
    kind === "key"
      ? "키가 맞지 않아요. 다시 확인해 주세요"
      : kind === "offline"
        ? "인터넷이 끊겨서 확인하지 못했어요"
        : kind === "busy" || kind === "limit"
          ? "AI 회사가 바빠요. 잠시 뒤에 다시 해 주세요"
          : "확인하지 못했어요. 키를 다시 확인해 주세요",
  model: "모델",
  custom: "직접 입력",
  customName: "모델 이름",
  customHint: "모델 이름 (API에 보내는 이름)",
  isDefault: "기본",
  noList: "키를 넣으면 쓸 수 있는 모델 목록을 Google에서 받아 와요.",
  depth: "생각 깊이",
  depths: [
    ["off", "끔"],
    ["normal", "보통"],
    ["deep", "깊게"],
  ] as const satisfies readonly (readonly [Depth, string])[],
  depthHint: {
    off: "가장 짧게 생각하고 바로 답해요. 빠르고 비용이 적어요.",
    normal: "잠깐 생각하고 답해요.",
    deep: "오래 생각하고 답해요. 답이 늦고 비용이 더 들어요.",
  } satisfies Record<Depth, string>,
  note: "키는 이 기기에만 저장돼요. 저장한 뒤에는 끝 네 자리만 보여요.",
  /** ② 내 서버 (A-08, 시안 E2의 글귀를 따른다) */
  noteServer: "키는 내 서버에만 암호화해서 저장해요. 저장한 뒤에는 끝 네 자리만 보여요.",
} as const;

/** 첫 설정 2단계 AI 키 글귀 (시안 E2) */
export const SETUP_COPY = {
  step: "2 / 3",
  title: "AI 키",
  lead: "답장을 만들 AI의 키예요. 붙여넣으면 바로 확인해요.",
  later: "모델과 생각 깊이는 기본값으로 시작해요. 나중에 폰 관리 → 메뉴 → 설정에서 바꿔요.",
  note: "키는 내 서버에만 암호화해서 저장해요.",
  next: "다음",
  skip: "나중에 할게요",
} as const;
