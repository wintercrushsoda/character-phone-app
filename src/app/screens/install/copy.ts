/** 설치 안내 글귀 전부 (시안 E0·E3·E6). 문구를 고칠 때는 이 파일만 고친다 */

/** E3 첫 설정 3단계 */
export const SETUP_INSTALL_COPY = {
  step: "3 / 3",
  back: "뒤로",
  // 안드로이드
  androidTitle: "설치하고 알림 켜기",
  androidLead: "둘 다 해 두면 앱을 꺼도 톡이 와요.",
  preview: "홈 화면에 이렇게 생겨요",
  previewAria: "홈 화면에 내 폰 아이콘이 생겨요",
  installRow: "홈 화면에 설치",
  installSub: "모든 폰을 여기서 골라 열어요",
  install: "설치",
  notiRow: "알림 켜기",
  notiSub: "새 메시지가 오면 알려 줘요",
  notiOn: "켜기",
  done: "완료",
  blocked: "막힘",
  start: "시작하기",
  later: "나중에 할게요",
  // 아이폰
  iosTitle: "홈 화면에 추가하기",
  iosLead: "Safari에서 세 번만 누르면 돼요.",
  notSafari: "아이폰은 Safari에서만 설치돼요.",
  notSafariSub: "주소를 복사해 Safari에 붙여넣어 주세요.",
  copyAddress: "주소 복사",
  copied: "복사됨",
  iosNote: "알림은 홈 화면에 생긴 아이콘으로 열면 켤 수 있어요.",
  added: "추가했어요",
} as const;

/** 아이폰 세 단계 (E3·E6이 같이 쓴다). 굵게 보일 말은 [ ]로 */
export const IOS_STEPS = {
  share: ["화면 아래 ", "공유", " 버튼 누르기"],
  addHome: ["", "홈 화면에 추가", " 고르기"],
  add: ["오른쪽 위 ", "추가", " 누르기"],
  addHomeShort: "홈 화면에 추가",
  addShort: "추가",
} as const;

/** 브라우저가 설치 창을 주지 않을 때 */
export const NO_PROMPT = "브라우저 메뉴(⋮)에서 '홈 화면에 추가' 또는 '앱 설치'를 눌러 주세요.";

/** E6 폰 하나 설치 */
export const PHONE_INSTALL_COPY = {
  head: "설치",
  back: "폰 관리로",
  lead: "이 폰만 홈 화면에 따로 생겨요. 아이콘을 누르면 잠금화면부터 열려요.",
  manager: "폰 관리",
  previewWill: (name: string) => `홈 화면에 ${name} 아이콘이 생길 자리`,
  previewDone: (name: string) => `홈 화면에 ${name} 아이콘이 생겼어요`,
  installRow: "홈 화면에 설치",
  installSub: "뜨는 창에서 '설치'를 눌러요",
  install: "설치",
  installing: "설치 중",
  done: "완료",
  notiRow: "알림",
  notiSub: "처음 설치할 때 켠 그대로 써요",
  notiState: { on: "켜짐", off: "꺼짐", blocked: "막힘" },
  iosOnly: "아이폰은 Safari에서 이 화면을 열었을 때만 설치돼요.",
  copyAddress: "주소 복사",
  copied: "복사됨",
  iosStep3: (name: string) => `이름이 ‘${name}’인지 보고 ‘추가’`,
  iosStep1: "화면 아래 공유 버튼 누르기",
  iosStep2: "‘홈 화면에 추가’ 고르기",
  iosNote: "알림은 새 아이콘으로 처음 열 때 켤 수 있어요.",
  open: (name: string) => `${name} 열기`,
  added: "추가했어요",
  later: "나중에 할게요",
  menuLabel: "홈 화면에 설치",
  menuDone: "설치됨",
} as const;

/** E0 PC에서 처음 열었을 때 */
export const PC_COPY = {
  title: ["폰 카메라로", "QR을 찍어 주세요"],
  lead: "폰에서 설치 비밀번호를 넣으면 그 폰이 첫 기기로 등록돼요.",
  steps: ["폰 카메라 열기", "QR 찍고 뜨는 주소 열기", "설치 비밀번호 넣기"],
  waiting: "폰을 기다리는 중 · 연결되면 이 화면이 저절로 넘어가요",
  qrAria: "폰에서 열 주소 QR",
  direct: "주소 직접 열기",
  copy: "복사",
  copied: "복사됨",
  copyAria: "주소 복사",
  here: "이 컴퓨터에서 먼저 할게요",
} as const;
