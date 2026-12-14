import { useSyncExternalStore } from "react";

/** 화면 테마 고르기 (T7). 자동 = 기기의 밝음·어둠 설정(prefers-color-scheme)을 따라간다 */
export type ThemeMode = "auto" | "light" | "dark";

/** 이 기기에만 저장한다 (기기마다 밝기 취향이 달라서 다른 기기와 맞추지 않는다) */
const KEY = "cp:ui:theme";
const MODES: readonly ThemeMode[] = ["auto", "light", "dark"];

function read(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    return MODES.includes(v as ThemeMode) ? (v as ThemeMode) : "auto";
  } catch {
    return "auto";
  }
}

let mode: ThemeMode = typeof window === "undefined" ? "auto" : read();
const listeners = new Set<() => void>();

const media = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: light)")
    : null;

/** 지금 실제로 보이는 쪽 */
export function resolveTheme(m: ThemeMode, deviceLight: boolean): "light" | "dark" {
  if (m === "auto") return deviceLight ? "light" : "dark";
  return m;
}

let changeTimer: ReturnType<typeof setTimeout> | undefined;

/** <html data-theme>을 맞춘다. animate면 300ms 동안 색만 부드럽게 바뀐다 */
function apply(animate: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const next = resolveTheme(mode, media()?.matches ?? false);
  if (root.dataset.theme === next) return;
  if (animate) {
    root.dataset.themeChanging = "";
    clearTimeout(changeTimer);
    changeTimer = setTimeout(() => delete root.dataset.themeChanging, 320);
  }
  root.dataset.theme = next;
}

/** 테마를 바꾸고 저장한다 */
export function setThemeMode(m: ThemeMode) {
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // 저장 공간이 막힌 브라우저에서는 이번 실행 동안만 기억한다
  }
  apply(true);
  for (const f of listeners) f();
}

/** 고른 테마 (자동 · 밝게 · 어둡게) */
export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => mode,
    () => "auto",
  );
}

// 처음 불러올 때 바로 맞춰서 화면이 어둡게 번쩍이지 않게 한다. 자동이면 기기 설정이 바뀔 때 따라간다
apply(false);
media()?.addEventListener?.("change", () => apply(true));
