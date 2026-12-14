import type { PairId, PhoneId, Timestamp } from "./ids";

/**
 * 폰마다 다른 색 4개. 화면 분위기는 이 색이 정한다 (docs/DESIGN_STANDARD.md 2장).
 * - bg: 배경 바탕 · c1, c2: 흐린 방울 두 개 · soft: 날짜·이름 같은 포인트 글자
 */
export interface PhoneColors {
  bg: string;
  c1: string;
  c2: string;
  soft: string;
}

/**
 * 내 사진 배경을 화면에 맞춘 자리 (시안 K3).
 * x·y는 사진의 어느 쪽을 보일지 0~1 (0.5 = 가운데, CSS object-position과 같은 뜻), z는 확대 1~3.
 * 화면 크기와 상관없이 같은 뜻이라 폰·PC 어디서나 비슷하게 보인다.
 */
export interface WallFit {
  x: number;
  y: number;
  z: number;
}

/**
 * 꾸미기에서 고른 배경 (P-07, 시안 K1·K2·K3).
 * 배경 이름은 "모양:색 묶음" 꼴이다. 예: "blob:rose", "grad:sea", "solid:ink".
 * 내 사진이면 "photo:<사진 번호>" (이 폰 사진첩의 사진, core/wallpaper)
 */
export interface PhoneWallpaper {
  /** 잠금화면 배경. 없으면 폰 색 물방울 (예전 배경) */
  lock?: string;
  /** 홈 화면·앱 배경. 없으면 폰 색 물방울 */
  home?: string;
  /**
   * 넓은 화면(PC)에서 폰 바깥에 깔리는 흐린 배경. 없거나 "same"이면 홈 배경을 따라간다.
   * 기본 배경 이름 또는 내 사진 "photo:<번호>" (시안 K4, 가운데 꽉 채움)
   */
  outside?: string;
  /** 바깥 배경 흐림 정도 0~100 (%). 100 = 80px. 없으면 50 */
  blur?: number;
  /** 잠금화면이 내 사진일 때 맞춘 자리. 없으면 가운데 꽉 채움 */
  lockFit?: WallFit;
  /** 홈 화면이 내 사진일 때 맞춘 자리. 없으면 가운데 꽉 채움 */
  homeFit?: WallFit;
}

/** 페어들을 담는 "폰". 폰마다 홈 화면 아이콘이 따로 생긴다. */
export interface Phone {
  id: PhoneId;
  /** 홈 화면 아이콘 아래 이름. 폰 관리 화면의 큰 제목으로도 쓴다. */
  name: string;
  /** 통신사 이름. 화면에 더는 보이지 않는다 (옛 데이터 호환용으로 남겨 둠) */
  carrier: string;
  colors: PhoneColors;
  iconPhotoId: string | null;
  /** 이 폰에 담긴 페어. 개수 제한 없음. 순서 = 친구 목록 순서. 첫 페어가 잠금화면 기념일에 쓰인다. */
  pairIds: PairId[];
  /** 잠금 암호. 비어 있으면 암호 없이 열린다. 화면 가리개일 뿐 보안 기능이 아니다. */
  passcode: string;
  /** 꾸미기에서 고른 배경. 예전 폰에는 없다 (없으면 지금 배경 그대로) */
  wallpaper?: PhoneWallpaper;
  /** 자동 잠금 시간 (분). 0 = 안 함. 없으면 5분 (폰 설정, core/phoneSettings) */
  autoLock?: number;
  /** 다른 앱을 쓰는 중 답장이 오면 위에 뜨는 배너. 없으면 켜짐 */
  banner?: boolean;
  /** 새 메시지 알림음. 없으면 켜짐 */
  sound?: boolean;
  /**
   * 앱 아이콘을 바꾼 것 (시안 L2): 앱 이름(메신저 = "messenger" 등) → 이 폰 사진첩의 사진 번호.
   * 없는 앱은 기본 아이콘. 사진첩에서 그 사진을 지우면 기본 아이콘으로 돌아간다.
   */
  appIcons?: Partial<Record<string, string>>;
  /** 폰 테마 (시안 M1). 없으면 기본 (core/themes의 phoneThemeOf가 채운다) */
  theme?: PhoneThemeChoice;
  /** 채팅방 테마 (시안 M2). 이 폰의 모든 대화방에 같이 쓴다. 없으면 기본(폰 색) */
  chatTheme?: ChatThemeChoice;
  updatedAt: Timestamp;
}

/** 폰 테마에서 고른 것 (시안 M1). 값이 없거나 모르는 값이면 기본으로 본다 */
export interface PhoneThemeChoice {
  /** 포인트 색: "auto"(배경화면 색 따라가기) 또는 폰 색 묶음 이름(rose, sea …) */
  accent?: string;
  /** 위젯 재질: clear 맑게 · mid 보통 · deep 진하게 */
  glass?: string;
  /** 잠금화면 시계 글꼴: bold · regular · thin · round */
  clock?: string;
  /** 앱 아이콘 모양: square 둥근 네모 · soft 더 둥글게 · circle 동그라미 */
  shape?: string;
  /** 앱 아이콘 바탕: glass 유리 · accent 포인트 색 */
  fill?: string;
}

/** 채팅방 색 묶음 (시안 M2). 색은 "#RRGGBB" 또는 "rgba(…)" */
export interface ChatColors {
  /** 대화방 바탕 */
  bg: string;
  /** 내 말풍선 */
  me: string;
  /** 캐릭터 말풍선 */
  other: string;
  /** 말풍선 둥글기 (px, 6~24) */
  radius: number;
}

/**
 * 카카오톡 테마의 말풍선 그림 한 장. 그림은 작아서 data: 주소로 테마 안에 둔다.
 * w·h·capX·capY·inset은 모두 pt(화면 px). 그림은 scale배 크기로 들어 있다.
 */
export interface KakaoBubble {
  src: string;
  w: number;
  h: number;
  /** 가로·세로로 늘어나는 한 줄의 자리 (왼쪽·위에서) */
  capX: number;
  capY: number;
  /** 말풍선 가장자리에서 글자까지: 위 · 왼쪽 · 아래 · 오른쪽 */
  inset: [number, number, number, number];
}

/** 카카오톡 테마에서 가져온 그림 모양 (색만으로는 안 되는 것) */
export interface KakaoLook {
  /** 대화방 바탕 그림 (프로필 사진과 같은 공용 사진 칸의 번호. 커서 테마 안에 두지 않는다) */
  bgImageId?: string;
  me?: KakaoBubble;
  /** 이어지는 내 말풍선 (없으면 me) */
  meGroup?: KakaoBubble;
  other?: KakaoBubble;
  otherGroup?: KakaoBubble;
  meInk?: string;
  otherInk?: string;
  /** 입력창 바탕 색 */
  inputBg?: string;
  /** 사진 없는 사람의 기본 프로필 그림 (data: 주소) */
  profile?: string;
}

/** 테마 파일(.ktheme)에서 불러온 채팅방 테마 */
export interface ImportedChatTheme extends ChatColors {
  id: string;
  name: string;
  /** 말풍선·바탕 그림 (그림을 못 읽었으면 없음, 색만 쓴다) */
  kakao?: KakaoLook;
}

/** 채팅방 배경 사진 (시안 M4). 말풍선 색은 테마를 그대로 따른다 */
export interface ChatPhotoChoice {
  /** wall = 폰 홈 배경화면과 같게 · photo = 이 폰 사진첩의 사진 */
  from: "wall" | "photo";
  /** from이 photo일 때 사진 번호 */
  id?: string;
  /** 어둡게 0~70 (%). 없으면 30 */
  dim?: number;
  /** 흐림 0~100 (%). 100 = 20px. 없으면 0 */
  blur?: number;
}

export interface ChatThemeChoice {
  /** 고른 테마: 기본 테마 이름(base, night, cream, mint) · "mine" · 불러온 테마 id */
  pick?: string;
  /** 배경 사진. 없으면 테마 바탕 색만 */
  photo?: ChatPhotoChoice;
  /** 내 테마 (고르지 않았어도 꾸민 값은 남겨 둔다) */
  mine?: ChatColors;
  imported?: ImportedChatTheme[];
}
