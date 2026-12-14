import { withSubject } from "@core/summary";

/** 먼저 톡 알림 글귀 전부 (시안 F1·F2). 문구를 고칠 때는 이 파일만 고친다 */
export const PUSH_COPY = {
  askTitle: "앱을 닫아도 먼저 톡 받기",
  askBody: (name: string) => `알림을 켜면 앱을 닫아 둬도 ${name}의 톡이 알림으로 와요.`,
  enable: "알림 받기",
  later: "나중에",
  iosTitle: "아이폰은 홈 화면에 두면 알림이 와요",
  iosBody: "Safari에서 홈 화면에 추가한 뒤, 거기서 열어 알림을 켜 주세요.",
  iosHow: "홈 화면에 추가하는 법",
  on: "이 기기로 알림이 와요",
  blocked: "알림이 막혀 있어요",
  fixHow: "푸는 방법",
  chatAsk: (name: string) =>
    `${withSubject(name)} 먼저 말을 걸었어요. 앱을 닫아도 받으려면 알림을 켜 주세요.`,
  chatNo: "괜찮아요",
  fixTitle: "알림 막힘 푸는 법",
  fixLead: "한 번 막으면 앱에서 다시 물어볼 수 없어요. 브라우저 설정에서 풀어 주세요.",
  fixSteps: [
    "주소창 왼쪽의 자물쇠(또는 ⓘ)를 눌러요.",
    '"알림"을 찾아 "허용"으로 바꿔요.',
    "이 화면으로 돌아와 새로고침해요.",
  ],
  iosSheetTitle: "홈 화면에 추가하는 법",
  iosSheetLead: "아이폰은 홈 화면에서 연 앱에만 알림이 와요.",
  iosSteps: [
    "Safari 아래쪽 가운데의 공유 단추(네모에 위 화살표)를 눌러요.",
    '목록에서 "홈 화면에 추가"를 눌러요.',
    "홈 화면에 생긴 아이콘으로 열고, 알림 받기를 눌러요.",
  ],
  ok: "알겠어요",
  settingsLabel: "알림",
  settingsRow: "먼저 톡 알림",
  values: {
    quick: "내 서버 버전에서",
    ios: "홈 화면에 두면",
    unsupported: "이 브라우저는 안 돼요",
    granted: "켜짐",
    denied: "막힘",
    default: "꺼짐",
  },
} as const;
