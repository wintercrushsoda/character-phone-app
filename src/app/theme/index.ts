import type { PhoneColors } from "@core/types";
import type { CSSProperties } from "react";
import "./tokens.css";
import "./motion.css";

/** 폰 색 4개를 CSS 변수(--p-bg, --p-c1, --p-c2, --p-soft)로 바꾼다. 아래쪽 요소는 이 변수로 색을 칠한다. */
export function phoneColorVars(c: PhoneColors): CSSProperties {
  return {
    "--p-bg": c.bg,
    "--p-c1": c.c1,
    "--p-c2": c.c2,
    "--p-soft": c.soft,
  } as CSSProperties;
}
export { kakaoAttrs, kakaoVars } from "./kakaoLook";
export { importKtheme, isApkTheme } from "./ktheme";
export { resolveTheme, setThemeMode, type ThemeMode, useThemeMode } from "./mode";
