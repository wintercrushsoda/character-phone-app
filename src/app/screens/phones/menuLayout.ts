/**
 * 폰 관리 메뉴·꾸미기 창의 항목 순서와 숨김 (시안 Q1·Q2).
 * 이 기기에만 저장한다. 화면 배치 취향이라 다른 기기와 맞추지 않는다.
 */

export type MenuSheet = "menu" | "decorate";

export interface MenuLayout {
  /** 항목 이름표(id) 순서. 여기 없는 항목은 원래 순서대로 맨 뒤에 붙는다 */
  order: string[];
  /** 숨긴 항목 이름표 */
  hidden: string[];
}

export type MenuLayouts = Partial<Record<MenuSheet, MenuLayout>>;

export const EMPTY_LAYOUT: MenuLayout = { order: [], hidden: [] };

/** 저장된 순서대로 줄 세우고, 보이는 것과 숨긴 것으로 나눈다 */
export function arrange<T extends { id: string }>(
  items: T[],
  layout: MenuLayout = EMPTY_LAYOUT,
): { shown: T[]; hidden: T[] } {
  const rank = (id: string) => {
    const i = layout.order.indexOf(id);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const sorted = items
    .map((item, n) => ({ item, n }))
    .sort((a, b) => rank(a.item.id) - rank(b.item.id) || a.n - b.n)
    .map((x) => x.item);
  return {
    shown: sorted.filter((i) => !layout.hidden.includes(i.id)),
    hidden: sorted.filter((i) => layout.hidden.includes(i.id)),
  };
}

/**
 * 지금 보이는 순서(shownIds)를 저장할 순서로 바꾼다.
 * 지금 창에 없는 항목(암호가 없을 때의 "암호 지우기" 등)의 자리는 그대로 둔다.
 */
function withShown(layout: MenuLayout, shownIds: string[]): MenuLayout {
  const rest = layout.order.filter((id) => !shownIds.includes(id));
  return { ...layout, order: [...shownIds, ...rest] };
}

/** 보이는 항목을 from 자리에서 to 자리로 옮긴다 */
export function moveItem(
  layout: MenuLayout,
  shownIds: string[],
  from: number,
  to: number,
): MenuLayout {
  if (from === to || from < 0 || to < 0 || from >= shownIds.length || to >= shownIds.length) {
    return layout;
  }
  const next = [...shownIds];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id as string);
  return withShown(layout, next);
}

/** 숨기기: 숨긴 항목 묶음 맨 아래로 */
export function hideItem(layout: MenuLayout, shownIds: string[], id: string): MenuLayout {
  if (layout.hidden.includes(id)) return layout;
  const base = withShown(layout, shownIds);
  return { order: base.order, hidden: [...layout.hidden, id] };
}

/** 보이기: 보이는 항목 맨 아래로 */
export function showItem(layout: MenuLayout, shownIds: string[], id: string): MenuLayout {
  const base = withShown(layout, [...shownIds.filter((x) => x !== id), id]);
  return { order: base.order, hidden: layout.hidden.filter((x) => x !== id) };
}

/** 끄는 동안 손가락이 dy만큼 움직였을 때 놓일 자리 (줄 높이 rowH) */
export function dropIndex(from: number, dy: number, rowH: number, count: number): number {
  return Math.max(0, Math.min(count - 1, from + Math.round(dy / rowH)));
}

/** 끄는 동안 다른 줄이 비켜나는 거리 (위로 또는 아래로 한 줄) */
export function shiftFor(n: number, from: number, to: number, rowH: number): number {
  if (from < to && n > from && n <= to) return -rowH;
  if (from > to && n < from && n >= to) return rowH;
  return 0;
}

/** 저장값 읽기. 모양이 이상하면 빈 값 */
export function parseLayouts(raw: string | null): MenuLayouts {
  if (!raw) return {};
  try {
    const data = JSON.parse(raw) as unknown;
    if (!data || typeof data !== "object") return {};
    const out: MenuLayouts = {};
    for (const sheet of ["menu", "decorate"] as const) {
      const v = (data as Record<string, unknown>)[sheet] as Partial<MenuLayout> | undefined;
      if (!v || typeof v !== "object") continue;
      const strings = (a: unknown) =>
        Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
      out[sheet] = { order: strings(v.order), hidden: strings(v.hidden) };
    }
    return out;
  } catch {
    return {};
  }
}

/** 예전 메뉴의 "캐릭터"·"나" 두 줄 (지금은 "프로필" 한 줄, 시안 S1 B안) */
const OLD_PROFILE_ROWS = ["characters", "personas"];

/**
 * 예전 저장값 옮기기: 캐릭터·나 중 앞에 있던 자리에 "프로필"을 둔다.
 * 둘 다 숨겼을 때만 프로필도 숨긴다 (하나라도 보였으면 그 길은 남아야 하니까).
 */
export function migrateLayouts(layouts: MenuLayouts): MenuLayouts {
  const m = layouts.menu;
  const isOld = (id: string) => OLD_PROFILE_ROWS.includes(id);
  if (!m || ![...m.order, ...m.hidden].some(isOld)) return layouts;
  const first = m.order.findIndex(isOld);
  const order = m.order.filter((id) => !isOld(id) && id !== "profiles");
  const at = first < 0 ? 0 : m.order.slice(0, first).filter((id) => !isOld(id)).length;
  order.splice(at, 0, "profiles");
  const bothHidden = OLD_PROFILE_ROWS.every((id) => m.hidden.includes(id));
  const hidden = m.hidden.filter((id) => !isOld(id) && id !== "profiles");
  return { ...layouts, menu: { order, hidden: bothHidden ? [...hidden, "profiles"] : hidden } };
}
