import { PHONE_PALETTES } from "@core/profiles";
import type { Phone, PhoneThemeChoice } from "@core/types";

/**
 * 폰 테마 (시안 M1): 포인트 색(T-01) · 위젯 재질(T-05) · 잠금화면 시계(T-06) · 앱 아이콘 모양과 바탕.
 * 화면은 phoneThemeOf로 빈 값을 채운 뒤, themeVars로 CSS 변수를 얻어 폰 틀에 깐다.
 */

export const GLASSES = [
  { id: "clear", label: "맑게", alpha: 0.1, blur: 12 },
  { id: "mid", label: "보통", alpha: 0.2, blur: 24 },
  { id: "deep", label: "진하게", alpha: 0.32, blur: 30 },
] as const;

export const CLOCKS = [
  { id: "bold", label: "굵게", weight: 700, track: "-0.035em", round: false },
  { id: "regular", label: "보통", weight: 500, track: "-0.03em", round: false },
  { id: "thin", label: "얇게", weight: 200, track: "-0.02em", round: false },
  { id: "round", label: "둥글게", weight: 600, track: "-0.02em", round: true },
] as const;

export const SHAPES = [
  { id: "square", label: "둥근 네모", radius: "27%" },
  { id: "soft", label: "더 둥글게", radius: "38%" },
  { id: "circle", label: "동그라미", radius: "50%" },
] as const;

export const FILLS = [
  { id: "glass", label: "유리 바탕" },
  { id: "accent", label: "포인트 색 바탕" },
] as const;

/** 포인트 색 고르기: 맨 앞은 자동(배경 따라가기), 나머지는 폰 색 묶음의 soft */
export const ACCENTS: readonly { id: string; label: string; color: string | null }[] = [
  { id: "auto", label: "자동", color: null },
  ...PHONE_PALETTES.map((p) => ({ id: p.id, label: p.label, color: p.colors.soft })),
];

type Id<T extends readonly { id: string }[]> = T[number]["id"];

/** 화면이 바로 쓰는 폰 테마 (빈 값은 기본으로 채움) */
export interface PhoneTheme {
  accent: string;
  glass: Id<typeof GLASSES>;
  clock: Id<typeof CLOCKS>;
  shape: Id<typeof SHAPES>;
  fill: Id<typeof FILLS>;
}

export const DEFAULT_THEME: PhoneTheme = {
  accent: "auto",
  glass: "mid",
  clock: "bold",
  shape: "square",
  fill: "glass",
};

const pick = <T extends readonly { id: string }[]>(list: T, v: unknown, d: Id<T>): Id<T> =>
  list.some((x) => x.id === v) ? (v as Id<T>) : d;

export function phoneThemeOf(phone: Pick<Phone, "theme">): PhoneTheme {
  const t: PhoneThemeChoice = phone.theme ?? {};
  return {
    accent: ACCENTS.some((a) => a.id === t.accent) ? (t.accent as string) : "auto",
    glass: pick(GLASSES, t.glass, DEFAULT_THEME.glass),
    clock: pick(CLOCKS, t.clock, DEFAULT_THEME.clock),
    shape: pick(SHAPES, t.shape, DEFAULT_THEME.shape),
    fill: pick(FILLS, t.fill, DEFAULT_THEME.fill),
  };
}

/** 고른 포인트 색. 자동이면 null (배경화면 색 묶음의 soft를 그대로 쓴다) */
export function accentColor(theme: PhoneTheme): string | null {
  return ACCENTS.find((a) => a.id === theme.accent)?.color ?? null;
}

/** "장미", "자동 · 배경 따라" */
export function accentName(theme: PhoneTheme): string {
  const a = ACCENTS.find((x) => x.id === theme.accent);
  return theme.accent === "auto" ? "자동 · 배경 따라" : (a?.label ?? "");
}

/** 기본과 다른 것만 저장한다 (예전 폰과 같은 모양을 유지) */
export function themeChoice(theme: PhoneTheme): PhoneThemeChoice | undefined {
  const out: PhoneThemeChoice = {};
  for (const k of Object.keys(DEFAULT_THEME) as (keyof PhoneTheme)[]) {
    if (theme[k] !== DEFAULT_THEME[k]) out[k] = theme[k];
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * 폰 틀에 까는 CSS 변수. 위젯 유리(--glass-a, --glass-blur), 잠금 시계(--clock-*),
 * 아이콘 모양(--icon-radius). 포인트 색은 --p-soft를 덮어쓴다 (자동이면 그대로).
 * 아이콘 바탕은 변수가 아니라 data-icon-fill로 고른다.
 */
export function themeVars(theme: PhoneTheme): Record<string, string> {
  const g = GLASSES.find((x) => x.id === theme.glass) ?? GLASSES[1];
  const c = CLOCKS.find((x) => x.id === theme.clock) ?? CLOCKS[0];
  const s = SHAPES.find((x) => x.id === theme.shape) ?? SHAPES[0];
  const accent = accentColor(theme);
  return {
    "--glass-a": String(g.alpha),
    "--glass-blur": `${g.blur}px`,
    "--clock-weight": String(c.weight),
    "--clock-track": c.track,
    "--clock-font": c.round ? 'ui-rounded, "SF Pro Rounded", "Nunito", var(--font)' : "var(--font)",
    "--icon-radius": s.radius,
    ...(accent ? { "--p-soft": accent } : {}),
  };
}
