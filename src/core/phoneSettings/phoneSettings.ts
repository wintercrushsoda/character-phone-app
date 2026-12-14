import type { Phone } from "@core/types";

/** 자동 잠금에서 고를 수 있는 시간 (분). 0 = 안 함 (시안 L1) */
export const AUTO_LOCK_CHOICES: readonly (readonly [number, string])[] = [
  [1, "1분"],
  [5, "5분"],
  [10, "10분"],
  [30, "30분"],
  [0, "안 함"],
];

/** 처음 폰의 자동 잠금 (분) */
export const DEFAULT_AUTO_LOCK = 5;

/** 폰 이름·통신사 이름 최대 글자 수 */
export const PHONE_NAME_MAX = 12;

/** 화면이 바로 쓰는 폰 설정. 예전 폰처럼 값이 없으면 처음 값으로 채운다 */
export interface PhoneSettingsView {
  /** 분. 0 = 안 함 */
  autoLock: number;
  banner: boolean;
  sound: boolean;
}

export function settingsOf(phone: Phone): PhoneSettingsView {
  const known = AUTO_LOCK_CHOICES.some(([m]) => m === phone.autoLock);
  return {
    autoLock: known ? (phone.autoLock as number) : DEFAULT_AUTO_LOCK,
    banner: phone.banner !== false,
    sound: phone.sound !== false,
  };
}

/** "5분", "안 함" */
export function autoLockLabel(min: number): string {
  return AUTO_LOCK_CHOICES.find(([m]) => m === min)?.[1] ?? `${min}분`;
}

/** 안 만진 채 이만큼 지나면 잠근다 (밀리초). 안 함이면 null */
export function idleLockMs(min: number): number | null {
  return min > 0 ? min * 60_000 : null;
}

/** 아이콘을 바꿀 수 있는 앱 (시안 L2). 홈 화면 줄 → 독 순서. 이름은 홈 화면 아이콘 아래 글자와 같다 */
export const ICON_APPS = [
  { id: "calendar", name: "달력", place: "home" },
  { id: "clock", name: "시계", place: "home" },
  { id: "calculator", name: "계산기", place: "home" },
  { id: "messenger", name: "메신저", place: "dock" },
  { id: "photos", name: "사진첩", place: "dock" },
  { id: "memo", name: "메모", place: "dock" },
  { id: "settings", name: "폰 설정", place: "dock" },
] as const;

export type IconAppId = (typeof ICON_APPS)[number]["id"];

/** 바꾼 앱 아이콘만 (빈 값·모르는 앱은 뺀다) */
export function appIconsOf(phone: Phone): Partial<Record<IconAppId, string>> {
  const out: Partial<Record<IconAppId, string>> = {};
  for (const { id } of ICON_APPS) {
    const photo = phone.appIcons?.[id];
    if (photo) out[id] = photo;
  }
  return out;
}

/**
 * 사진첩에서 사진을 지우면 그 사진을 쓰던 앱 아이콘은 기본으로. 바뀐 것이 없으면 null.
 * 그림·글자 아이콘(`glyph:`·`text:`)은 사진이 아니라 그대로 둔다.
 */
export function withoutIconPhoto(phone: Phone, photoId: string): Phone["appIcons"] | null {
  const icons = phone.appIcons;
  if (!icons || !Object.values(icons).includes(photoId)) return null;
  return Object.fromEntries(Object.entries(icons).filter(([, v]) => v !== photoId));
}

/**
 * 폰에 들어올 때 처음 보일 화면.
 * - 그냥 들어옴: 잠금화면
 * - 폰 밖 메뉴에서 앱을 열려고 들어옴(enter): 잠금화면은 건너뛴다. 잠금 암호가 있으면 암호부터
 * - 폰 안 앱에서 폰 밖 화면에 다녀옴(resume): 자동 잠금 시간 안이면 잠금 없이 그 앱, 넘겼으면 잠금화면
 */
export function entryMode(
  open: { how: "enter" | "resume"; at: number } | null,
  now: number,
  idleMs: number | null,
  hasPasscode: boolean,
): "lock" | "pad" | "home" {
  if (!open) return "lock";
  if (open.how === "enter") return hasPasscode ? "pad" : "home";
  const fresh = idleMs === null || now - open.at < idleMs;
  return fresh ? "home" : "lock";
}
