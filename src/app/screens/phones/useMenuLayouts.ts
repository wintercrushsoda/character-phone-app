import { useState } from "react";
import {
  type MenuLayout,
  type MenuLayouts,
  type MenuSheet,
  migrateLayouts,
  parseLayouts,
} from "./menuLayout";

/** 이 기기에만 저장한다 (화면 배치 취향이라 다른 기기와 맞추지 않는다) */
const KEY = "cp:ui:menu-layout";

function read(): MenuLayouts {
  try {
    return migrateLayouts(parseLayouts(localStorage.getItem(KEY)));
  } catch {
    return {};
  }
}

/** 메뉴·꾸미기 창의 순서·숨김. 바꾸면 바로 저장한다 */
export function useMenuLayouts() {
  const [layouts, setLayouts] = useState<MenuLayouts>(read);
  const save = (sheet: MenuSheet, layout: MenuLayout) => {
    const next = { ...layouts, [sheet]: layout };
    setLayouts(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // 저장 공간이 막힌 브라우저에서는 이번 실행 동안만 기억한다
    }
  };
  return { layouts, save };
}

/** 기본값으로 되돌리기 (D-09): 메뉴·꾸미기 창의 순서·숨김을 처음으로 */
export function resetMenuLayouts() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 막힌 브라우저에서는 지울 것도 없다
  }
}
