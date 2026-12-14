import type {
  ChatColors,
  ChatPhotoChoice,
  ChatThemeChoice,
  ImportedChatTheme,
  KakaoLook,
  Phone,
} from "@core/types";

/**
 * 채팅방 테마 (시안 M2): 기본 테마 4개(T-02) · 내 테마 꾸미기(T-03) · 테마 파일 불러오기(T-04).
 * 이 폰의 모든 대화방에 같은 테마를 쓴다. 글자 색은 바탕 밝기에 따라 검정·흰색으로 정한다.
 */

/** 기본 테마. base는 폰 색을 그대로 쓰므로 색 대신 null */
export const CHAT_PRESETS: readonly { id: string; label: string; colors: ChatColors | null }[] = [
  { id: "base", label: "기본 (폰 색)", colors: null },
  {
    id: "night",
    label: "밤하늘",
    colors: {
      bg: "linear-gradient(180deg, #121A33 0%, #22355A 100%)",
      me: "#C9D6F0",
      other: "rgba(255,255,255,0.14)",
      radius: 20,
    },
  },
  {
    id: "cream",
    label: "크림",
    colors: { bg: "#F3EEE6", me: "#2A2A30", other: "#FFFFFF", radius: 18 },
  },
  {
    id: "mint",
    label: "민트",
    colors: {
      bg: "linear-gradient(180deg, #DCEFE4 0%, #B9DCC8 100%)",
      me: "#1F3D2D",
      other: "#FFFFFF",
      radius: 16,
    },
  },
];

/** 내 테마에서 고르는 색 (각 6개) */
export const MINE_BGS = ["#5A2A3C", "#22355A", "#1F3D2D", "#2A2A30", "#F3EEE6", "#E9DDF3"];
export const MINE_MES = ["#F0CDD8", "#C9D6F0", "#C7E0CF", "#F2D6B3", "#2A2A30", "#FFFFFF"];
export const MINE_OTHERS = [
  "rgba(255,255,255,0.2)",
  "#FFFFFF",
  "#3A3640",
  "#F0CDD8",
  "#C9D6F0",
  "#F2D6B3",
];
export const RADIUS_MIN = 6;
export const RADIUS_MAX = 24;
export const DEFAULT_MINE: ChatColors = {
  bg: "#22355A",
  me: "#F2D6B3",
  other: "rgba(255,255,255,0.2)",
  radius: 14,
};
/** 불러온 테마는 이만큼까지 */
export const IMPORTED_MAX = 12;

/** 배경 사진 어둡게·흐림 (시안 M4) */
export const PHOTO_DIM_DEFAULT = 30;
export const PHOTO_DIM_MAX = 70;
/** 흐림 100% = 20px */
export const photoBlurPx = (blur: number) => Math.round(blur * 0.2);

/** 화면이 바로 쓰는 배경 사진 설정 */
export interface ChatPhotoView {
  from: "wall" | "photo";
  /** from이 photo일 때 사진 번호 */
  id: string | null;
  /** 0~70 */
  dim: number;
  /** 0~100 */
  blur: number;
}

/** 화면이 바로 쓰는 채팅방 테마 설정 */
export interface ChatThemeView {
  pick: string;
  mine: ChatColors;
  imported: ImportedChatTheme[];
  /** 배경 사진. null = 사진 없음 */
  photo: ChatPhotoView | null;
}

const clampInt = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d;
};

/** 저장된 배경 사진을 믿을 수 있는 값으로. 사진을 고른다면서 번호가 없으면 사진 없음 */
export function chatPhotoOf(p: ChatPhotoChoice | undefined): ChatPhotoView | null {
  if (!p || (p.from !== "wall" && p.from !== "photo")) return null;
  if (p.from === "photo" && !p.id) return null;
  return {
    from: p.from,
    id: p.from === "photo" ? (p.id as string) : null,
    dim: clampInt(p.dim, 0, PHOTO_DIM_MAX, PHOTO_DIM_DEFAULT),
    blur: clampInt(p.blur, 0, 100, 0),
  };
}

const clampRadius = (r: unknown) =>
  Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(Number(r) || DEFAULT_MINE.radius)));

export function chatThemeOf(phone: Pick<Phone, "chatTheme">): ChatThemeView {
  const t: ChatThemeChoice = phone.chatTheme ?? {};
  const imported = (t.imported ?? []).filter((x) => x?.id && x.bg && x.me && x.other);
  const mine = t.mine ? { ...t.mine, radius: clampRadius(t.mine.radius) } : DEFAULT_MINE;
  const known =
    t.pick === "mine" ||
    CHAT_PRESETS.some((p) => p.id === t.pick) ||
    imported.some((x) => x.id === t.pick);
  return { pick: known ? (t.pick as string) : "base", mine, imported, photo: chatPhotoOf(t.photo) };
}

/** 고른 테마의 색. 기본(폰 색)이면 null */
export function chatColorsOf(view: ChatThemeView, id = view.pick): ChatColors | null {
  if (id === "mine") return view.mine;
  const imp = view.imported.find((x) => x.id === id);
  if (imp) return imp;
  return CHAT_PRESETS.find((p) => p.id === id)?.colors ?? null;
}

/** 고른 테마가 카카오톡 테마 파일에서 불러온 것이면 그 그림 모양 */
export function kakaoLookOf(view: ChatThemeView, id = view.pick): KakaoLook | undefined {
  return view.imported.find((x) => x.id === id)?.kakao;
}

/** 저장할 값. 아무것도 바꾸지 않았으면 undefined */
export function chatChoice(view: ChatThemeView): ChatThemeChoice | undefined {
  const same = JSON.stringify(view.mine) === JSON.stringify(DEFAULT_MINE);
  const p = view.photo;
  if (view.pick === "base" && same && view.imported.length === 0 && !p) return undefined;
  return {
    pick: view.pick,
    ...(same ? {} : { mine: view.mine }),
    ...(view.imported.length ? { imported: view.imported } : {}),
    ...(p
      ? {
          photo: {
            from: p.from,
            ...(p.from === "photo" && p.id ? { id: p.id } : {}),
            dim: p.dim,
            blur: p.blur,
          },
        }
      : {}),
  };
}

/** "#RRGGBB" · "#RGB" · "rgb(a)(…)" → [r, g, b, a]. 그러데이션이면 첫 색. 못 읽으면 null */
export function parseColor(c: string): [number, number, number, number] | null {
  const hex = c.match(/#([0-9a-f]{3,8})\b/i)?.[1];
  if (hex) {
    const full =
      hex.length <= 4
        ? hex
            .split("")
            .map((x) => x + x)
            .join("")
        : hex;
    const n = (i: number) => Number.parseInt(full.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), full.length >= 8 ? n(6) / 255 : 1];
  }
  const rgb = c.match(/rgba?\(([^)]+)\)/i)?.[1];
  if (rgb) {
    const [r = 0, g = 0, b = 0, a = 1] = rgb
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return [r, g, b, a];
  }
  return null;
}

/** 밝은 색인지 (글자를 검정으로 쓸지). 반투명이면 아래 바탕 밝기를 따른다 */
export function isLight(color: string, under?: string): boolean {
  const v = parseColor(color);
  if (!v) return false;
  if (v[3] < 0.6) return under ? isLight(under) : false;
  return (v[0] * 299 + v[1] * 587 + v[2] * 114) / 1000 > 150;
}

export const INK_DARK = "#16161B";
export const INK_LIGHT = "#FFF6F9";

/**
 * 메신저 .chat-theme 변수를 덮어쓸 값 (tokens.css). 기본이면 빈 묶음.
 * --chat-bg는 대화방 바탕, 나머지는 말풍선 색·글자 색·둥글기.
 * onPhoto면 배경 사진(어둡게 깐 위)이 바탕이라 어두운 바탕으로 보고 글자·날짜 칸을 밝게 한다 (시안 M4).
 */
export function chatVars(c: ChatColors | null, onPhoto = false): Record<string, string> {
  if (!c) return onPhoto ? PHOTO_VARS : {};
  const darkBg = onPhoto || !isLight(c.bg);
  const under = onPhoto ? "#202024" : c.bg;
  return {
    "--chat-bg": c.bg,
    "--chat-me-bg": c.me,
    "--chat-me-ink": isLight(c.me, under) ? INK_DARK : INK_LIGHT,
    "--chat-other-bg": c.other,
    "--chat-other-ink": isLight(c.other, under) ? INK_DARK : INK_LIGHT,
    "--chat-read": darkBg ? "var(--p-soft)" : INK_DARK,
    "--chat-time": darkBg ? "rgba(244,241,243,0.55)" : "rgba(22,22,27,0.5)",
    "--chat-radius": `${clampRadius(c.radius)}px`,
    "--chat-ink": darkBg ? INK_LIGHT : INK_DARK,
    "--chat-ink-2": darkBg ? "rgba(244,241,243,0.72)" : "rgba(22,22,27,0.62)",
    "--chat-chip": darkBg ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.06)",
    "--chat-input": darkBg ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.8)",
    ...(onPhoto ? PHOTO_VARS : {}),
  };
}

/** 사진 위에서는 날짜 칸을 어두운 유리로, 입력 칸을 밝은 유리로 (밝은 테마여도 읽히게) */
const PHOTO_VARS: Record<string, string> = {
  "--chat-chip": "rgba(0,0,0,0.28)",
  "--chat-input": "rgba(255,255,255,0.2)",
  "--chat-ink-2": "rgba(255,255,255,0.85)",
};
