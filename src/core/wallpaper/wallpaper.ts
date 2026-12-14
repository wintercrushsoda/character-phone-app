import { PHONE_PALETTES } from "@core/profiles";
import type { Phone, PhoneColors, WallFit } from "@core/types";

/**
 * 기본 배경 (P-07, 시안 K1·K2). 모양 3가지 × 폰 색 묶음 6개.
 * 배경을 고르면 그 색 묶음이 폰 안 분위기(포인트 색 soft 포함)를 정한다.
 */
export const WALL_KINDS = [
  ["blob", "물방울"],
  ["grad", "그러데이션"],
  ["solid", "단색"],
] as const;
export type WallKind = (typeof WALL_KINDS)[number][0];

/** 그려야 할 배경 하나 */
export interface WallLook {
  /** photo = 사진첩의 "배경으로 쓰기"로 고른 내 사진 (시안 X1) */
  kind: WallKind | "photo";
  /** 폰 안 분위기 색. 내 사진이면 폰 색 그대로 */
  colors: PhoneColors;
  /** 고른 색 묶음. null = 고르기 전 (폰 색 그대로) 또는 내 사진 */
  paletteId: string | null;
  /** 내 사진 배경이면 그 사진과 맞춘 자리 (시안 K3) */
  photo?: { phoneId: string; id: string; fit: WallFit };
}

/** 맞추기 전 자리: 가운데 꽉 채움 */
export const FIT_CENTER: WallFit = { x: 0.5, y: 0.5, z: 1 };
/** 확대는 1~3배 */
export const FIT_ZOOM_MAX = 3;

const clamp = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

/** 저장된 자리를 믿을 수 있는 값으로 (없거나 이상하면 가운데) */
export function fitOf(fit: Partial<WallFit> | undefined | null): WallFit {
  if (!fit) return FIT_CENTER;
  return {
    x: clamp(fit.x, 0, 1, 0.5),
    y: clamp(fit.y, 0, 1, 0.5),
    z: clamp(fit.z, 1, FIT_ZOOM_MAX, 1),
  };
}

/**
 * 맞춘 자리를 그리는 CSS. 사진을 꽉 채운(cover) 뒤, 고른 점(x·y)을 기준으로 z배 키운다.
 * 기준점이 화면의 같은 비율 자리에 머물러서 칸이 비는 일이 없다.
 */
export function fitStyle(fit: WallFit): {
  objectPosition: string;
  transformOrigin: string;
  transform: string | undefined;
} {
  const pos = `${+(fit.x * 100).toFixed(2)}% ${+(fit.y * 100).toFixed(2)}%`;
  return {
    objectPosition: pos,
    transformOrigin: pos,
    transform: fit.z > 1 ? `scale(${+fit.z.toFixed(3)})` : undefined,
  };
}

/**
 * 맞추기 화면에서 끈 만큼 자리를 옮긴다.
 * frame: 칸 크기, image: 사진 원래 크기, dx·dy: 손가락이 움직인 px.
 * 사진을 오른쪽으로 끌면 왼쪽 부분이 보이도록 x가 줄어든다.
 */
export function dragFit(
  fit: WallFit,
  frame: { w: number; h: number },
  image: { w: number; h: number },
  dx: number,
  dy: number,
): WallFit {
  const s = Math.max(frame.w / image.w, frame.h / image.h) * fit.z;
  const extraW = image.w * s - frame.w;
  const extraH = image.h * s - frame.h;
  return {
    ...fit,
    x: extraW > 0.5 ? clamp(fit.x - dx / extraW, 0, 1, 0.5) : fit.x,
    y: extraH > 0.5 ? clamp(fit.y - dy / extraH, 0, 1, 0.5) : fit.y,
  };
}

/** 흐림 기본값 (예전 화면과 같은 40px) */
export const DEFAULT_BLUR = 50;
/** 흐림 100% = 80px */
export const blurPx = (blur: number) => Math.round(blur * 0.8);

const isKind = (k: string): k is WallKind => WALL_KINDS.some(([id]) => id === k);

export const wallKey = (kind: WallKind, paletteId: string) => `${kind}:${paletteId}`;
/** 내 사진 배경 이름 */
export const photoWallKey = (photoId: string) => `photo:${photoId}`;

/** 배경 이름 → 그릴 배경. 모르는 이름이면 폰 색 물방울. 내 사진은 phoneId가 있어야 그린다 */
export function lookOf(
  key: string | undefined,
  phoneColors: PhoneColors,
  phoneId?: string,
  fit?: Partial<WallFit>,
): WallLook {
  const [kind = "", id = ""] = (key ?? "").split(":");
  if (kind === "photo" && id && phoneId)
    return {
      kind: "photo",
      colors: phoneColors,
      paletteId: null,
      photo: { phoneId, id, fit: fitOf(fit) },
    };
  const palette = PHONE_PALETTES.find((p) => p.id === id);
  if (!palette || !isKind(kind)) return { kind: "blob", colors: phoneColors, paletteId: null };
  return { kind, colors: palette.colors, paletteId: palette.id };
}

/** 보이는 이름 ("그러데이션 · 밤바다") */
export function lookName(look: WallLook): string {
  if (look.kind === "photo") return "내 사진";
  const kind = WALL_KINDS.find(([id]) => id === look.kind)?.[1] ?? "";
  const palette = PHONE_PALETTES.find((p) => p.id === look.paletteId)?.label ?? "폰 색";
  return `${kind} · ${palette}`;
}

/** 화면이 바로 쓰는 배경 설정 */
export interface WallpaperChoice {
  lock: WallLook;
  home: WallLook;
  /** 바깥에 깔 배경. 따라가기면 홈 배경과 같다 */
  outside: WallLook;
  /** 바깥 배경을 따로 골랐는지 */
  ownOutside: boolean;
  /** 0~100 */
  blur: number;
}

export function wallpaperOf(
  phone: Pick<Phone, "wallpaper" | "colors"> & { id?: string },
): WallpaperChoice {
  const w = phone.wallpaper ?? {};
  const home = lookOf(w.home, phone.colors, phone.id, w.homeFit);
  // 바깥 배경은 기본 배경(색 묶음이 있는 것) 또는 내 사진(시안 K4). 모르는 값이면 따라가기
  const outside =
    w.outside && w.outside !== "same" ? lookOf(w.outside, phone.colors, phone.id) : null;
  const own = !!outside && (outside.kind === "photo" || !!outside.paletteId);
  const raw = Number.isFinite(w.blur) ? (w.blur as number) : DEFAULT_BLUR;
  return {
    lock: lookOf(w.lock, phone.colors, phone.id, w.lockFit),
    home,
    outside: own && outside ? outside : home,
    ownOutside: own,
    blur: Math.min(100, Math.max(0, Math.round(raw))),
  };
}
