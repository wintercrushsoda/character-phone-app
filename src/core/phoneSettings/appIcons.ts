import { parseColor } from "@core/themes";

/**
 * 폰 안 앱 아이콘 세트와 바꾸기 (시안 A1, DESIGN_STANDARD "앱 아이콘 세트 · 파비콘 · 설치 아이콘").
 * 그림은 모두 같은 규칙: 24칸, 선 굵기 1.7, 둥근 끝·둥근 꺾임. 길(path) 하나로 그린다.
 *
 * 바꾼 아이콘은 예전처럼 `phone.appIcons[앱] = 글자 하나`로 저장한다(동기화·백업 모양을 그대로 두려고).
 * - 사진: 사진 번호 그대로 (예전 값과 같다)
 * - 그림: `glyph:<그림 이름>`
 * - 글자: `text:<바탕 색 번호>:<글자>`
 */

/** 기본 세트 그림. 달력은 날짜를 글자로 보여 줘서 그림이 없다. 메신저는 채운 말풍선 */
export const BASE_GLYPHS = {
  messenger:
    "M12 4.5c-4.7 0-8.5 3-8.5 6.8 0 2.2 1.3 4.1 3.3 5.4L6 20l3.6-2c.8.2 1.6.3 2.4.3 4.7 0 8.5-3 8.5-6.8S16.7 4.5 12 4.5z",
  photos:
    "M6.5 5h11a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-11a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3zM7.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0M4 17l5-4.5 3.5 3 3-2.5 4.5 4",
  memo: "M7 3.5h7.5l4 4V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM14.5 3.5v4h4M8.5 11.5h7M8.5 15h5",
  settings:
    "M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M7 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0",
  clock: "M3.5 12a8.5 8.5 0 1 0 17.0 0a8.5 8.5 0 1 0 -17.0 0M12 7v5l3.5 2",
  calculator:
    "M8 3.5h8a3 3 0 0 1 3 3v11a3 3 0 0 1 -3 3h-8a3 3 0 0 1 -3 -3v-11a3 3 0 0 1 3 -3zM8.5 7.5h7M8.3 12h.4M11.8 12h.4M15.3 12h.4M8.3 16h.4M11.8 16h.4M15.3 16h.4",
  /** 내 앱(src/custom-apps)의 예시 "물 마시기" */
  water: "M12 3.5s-6 6.5-6 10.5a6 6 0 0 0 12 0c0-4-6-10.5-6-10.5zM9 14.5a3 3 0 0 0 3 3",
} as const;

/** 바꾸기에서 고르는 그림 16개 (같은 규칙) */
export const ICON_GLYPHS = [
  [
    "heart",
    "하트",
    "M12 19.5s-7-4.3-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.3c0 4.9-7 9.2-7 9.2z",
  ],
  ["star", "별", "M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"],
  ["moon", "달", "M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"],
  [
    "note",
    "음표",
    "M9 18V6l10-2v12M4.0 18a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0M14.0 16a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0",
  ],
  [
    "cup",
    "컵",
    "M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M9 3.5v2M12 3.5v2",
  ],
  ["book", "책", "M4 5.5c3-1 5.5-1 8 1 2.5-2 5-2 8-1V19c-3-1-5.5-1-8 1-2.5-2-5-2-8-1zM12 6.5V20"],
  [
    "camera",
    "카메라",
    "M6.5 7h11a3 3 0 0 1 3 3v6a3 3 0 0 1 -3 3h-11a3 3 0 0 1 -3 -3v-6a3 3 0 0 1 3 -3zM8.8 13a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0M9 7l1.2-2.5h3.6L15 7",
  ],
  ["leaf", "잎", "M5 19c0-8 5-13 14-14 0 9-5 14-13 14zM5 19l8-8"],
  ["cloud", "구름", "M7.5 18.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.6 1.3 3.4 3.4 0 0 1-.5 6.7z"],
  [
    "gift",
    "선물",
    "M6 9h12a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2zM3.5 9h17M12 9v11M12 9c-1.5-4-6-4-5-1.5C7.6 9 12 9 12 9zM12 9c1.5-4 6-4 5-1.5-.6 1.5-5 1.5-5 1.5z",
  ],
  [
    "home",
    "집",
    "M4 11l8-6.5 8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19zM10 20.5v-5h4v5",
  ],
  [
    "sparkle",
    "반짝",
    "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z",
  ],
  [
    "cat",
    "고양이",
    "M5 9V4l4 3h6l4-3v5c0 6-3 10-7 10S5 15 5 9zM9.5 12.5h.1M14.5 12.5h.1M11 15.5h2",
  ],
  [
    "ribbon",
    "리본",
    "M12 12c-3-4-8-5-8-1.5S9 15 12 12zM12 12c3-4 8-5 8-1.5S15 15 12 12zM12 12l-3 8M12 12l3 8",
  ],
  [
    "flower",
    "꽃",
    "M9.8 12a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0M12 9.8a3 3 0 1 1 0-6 3 3 0 1 1 0 6M14.2 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0M12 14.2a3 3 0 1 1 0 6 3 3 0 1 1 0-6M9.8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  ],
  [
    "key",
    "열쇠",
    "M4.5 14a3.5 3.5 0 1 0 7.0 0a3.5 3.5 0 1 0 -7.0 0M10.5 11.5L19 3M16 6l2.5 2.5M14 8l2 2",
  ],
] as const;
export type GlyphId = (typeof ICON_GLYPHS)[number][0];

/** 글자 아이콘의 바탕 색 6개. 마지막 앞(짙은 색)만 글자가 밝다 */
export const TEXT_ICON_COLORS = [
  "#F0CDD8",
  "#CFE0F5",
  "#DDEFD9",
  "#FFE7A8",
  "#2A1520",
  "#FFFFFF",
] as const;
export const TEXT_ICON_DARK = 4;
/** 글자 아이콘은 2글자까지 */
export const TEXT_ICON_MAX = 2;

export type IconChoice =
  | { kind: "photo"; photoId: string }
  | { kind: "glyph"; glyph: GlyphId }
  | { kind: "text"; text: string; color: number };

const graphemes = (s: string): string[] =>
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(s), (x) => x.segment)
    : Array.from(s);

/** 글자 아이콘에 넣을 글자: 앞뒤 빈칸을 빼고 2글자까지 */
export function cleanIconText(s: string): string {
  return graphemes(s.trim()).slice(0, TEXT_ICON_MAX).join("");
}

/** 저장된 글자 하나 → 고른 아이콘. 모르는 모양이면 null (기본 그림) */
export function parseIcon(raw: string | undefined | null): IconChoice | null {
  if (!raw) return null;
  if (raw.startsWith("glyph:")) {
    const id = raw.slice(6);
    return ICON_GLYPHS.some(([g]) => g === id) ? { kind: "glyph", glyph: id as GlyphId } : null;
  }
  if (raw.startsWith("text:")) {
    const m = /^text:(\d):(.+)$/su.exec(raw);
    const color = Number(m?.[1]);
    const text = cleanIconText(m?.[2] ?? "");
    if (!text || !(color >= 0 && color < TEXT_ICON_COLORS.length)) return null;
    return { kind: "text", text, color };
  }
  return { kind: "photo", photoId: raw };
}

/** 고른 아이콘 → 저장할 글자 */
export function iconValue(c: IconChoice): string {
  if (c.kind === "photo") return c.photoId;
  if (c.kind === "glyph") return `glyph:${c.glyph}`;
  return `text:${c.color}:${cleanIconText(c.text)}`;
}

export const glyphPath = (id: GlyphId): string => ICON_GLYPHS.find(([g]) => g === id)?.[2] ?? "";
export const glyphName = (id: GlyphId): string => ICON_GLYPHS.find(([g]) => g === id)?.[1] ?? "";

/** 이 아이콘이 쓰는 사진 번호 (사진이 아니면 null) */
export const iconPhotoId = (raw: string | undefined): string | null => {
  const c = parseIcon(raw);
  return c?.kind === "photo" ? c.photoId : null;
};

/**
 * 아이콘 밝기는 폰 테마가 아니라 배경화면 밝기를 따른다 (A1).
 * light = 밝은 배경 → 진한 유리(62%)에 짙은 선, dark = 어두운 배경 → 흰 유리(20%)에 흰 선.
 */
export type WallTone = "light" | "dark";

/** 0~255 밝기 → 밝음/어두움. 150보다 밝으면 밝은 배경으로 본다 */
export const toneOfBrightness = (y: number): WallTone => (y > 150 ? "light" : "dark");

/** 색 하나의 밝기 (0~255). 못 읽으면 0 (어두움) */
export function brightness(color: string): number {
  const v = parseColor(color);
  return v ? (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000 : 0;
}

/**
 * 기본 배경(물방울·그러데이션·단색)의 밝기. 화면에 보이는 넓이만큼 색을 섞어 잰다.
 * 내 사진 배경은 사진을 직접 읽어야 해서 여기서 다루지 않는다.
 */
export function wallToneOf(kind: string, colors: { bg: string; c1: string; c2: string }): WallTone {
  const [bg, c1, c2] = [colors.bg, colors.c1, colors.c2].map(brightness) as [
    number,
    number,
    number,
  ];
  if (kind === "solid") return toneOfBrightness(bg);
  if (kind === "grad") return toneOfBrightness((c1 + bg * 2 + c2) / 4);
  return toneOfBrightness(bg * 0.6 + c1 * 0.25 + c2 * 0.15);
}
