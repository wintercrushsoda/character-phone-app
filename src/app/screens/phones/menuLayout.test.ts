import { describe, expect, it } from "vitest";
import {
  arrange,
  dropIndex,
  hideItem,
  type MenuLayout,
  migrateLayouts,
  moveItem,
  parseLayouts,
  shiftFor,
  showItem,
} from "./menuLayout";

const items = ["a", "b", "c", "d"].map((id) => ({ id }));
const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("메뉴 편집", () => {
  it("저장값이 없으면 원래 순서 그대로 다 보인다", () => {
    const r = arrange(items);
    expect(ids(r.shown)).toEqual(["a", "b", "c", "d"]);
    expect(r.hidden).toEqual([]);
  });

  it("옮기기: 순서를 바꾸고, 저장값에 모르는 항목은 원래 순서로 뒤에 붙는다", () => {
    const l = moveItem({ order: [], hidden: [] }, ["a", "b", "c", "d"], 0, 2);
    expect(ids(arrange(items, l).shown)).toEqual(["b", "c", "a", "d"]);
    expect(ids(arrange([...items, { id: "e" }], l).shown)).toEqual(["b", "c", "a", "d", "e"]);
  });

  it("숨기기·보이기: 숨긴 건 아래 묶음으로, 다시 보이면 보이는 항목 맨 아래로", () => {
    let l = hideItem({ order: [], hidden: [] }, ["a", "b", "c", "d"], "b");
    let r = arrange(items, l);
    expect(ids(r.shown)).toEqual(["a", "c", "d"]);
    expect(ids(r.hidden)).toEqual(["b"]);
    l = showItem(l, ids(r.shown), "b");
    r = arrange(items, l);
    expect(ids(r.shown)).toEqual(["a", "c", "d", "b"]);
    expect(r.hidden).toEqual([]);
  });

  it("지금 창에 없는 항목의 자리는 지키고, 다 숨길 수도 있다", () => {
    const saved = { order: ["c", "x", "a", "b"], hidden: [] };
    const l = moveItem(saved, ["c", "a", "b"], 2, 0);
    expect(l.order).toEqual(["b", "c", "a", "x"]);
    let all: MenuLayout = { order: [], hidden: [] };
    for (const id of ["a", "b", "c", "d"]) all = hideItem(all, ids(arrange(items, all).shown), id);
    expect(arrange(items, all).shown).toEqual([]);
  });

  it("끌기: 놓일 자리와 비켜나는 거리", () => {
    expect(dropIndex(0, 60, 52, 4)).toBe(1);
    expect(dropIndex(0, 500, 52, 4)).toBe(3);
    expect(dropIndex(2, -200, 52, 4)).toBe(0);
    expect(shiftFor(1, 0, 2, 52)).toBe(-52);
    expect(shiftFor(3, 0, 2, 52)).toBe(0);
    expect(shiftFor(1, 3, 1, 52)).toBe(52);
  });

  it("저장값이 깨져 있으면 빈 값", () => {
    expect(parseLayouts("{")).toEqual({});
    expect(parseLayouts('{"menu":{"order":["a",1],"hidden":"x"}}')).toEqual({
      menu: { order: ["a"], hidden: [] },
    });
  });

  it("예전 캐릭터·나 저장값은 프로필 한 줄로 옮긴다", () => {
    const moved = migrateLayouts({
      menu: { order: ["settings", "personas", "devices", "characters"], hidden: ["characters"] },
    });
    expect(moved.menu).toEqual({ order: ["settings", "profiles", "devices"], hidden: [] });
    const both = migrateLayouts({
      menu: { order: ["devices", "characters", "personas"], hidden: ["characters", "personas"] },
    });
    expect(both.menu).toEqual({ order: ["devices", "profiles"], hidden: ["profiles"] });
    const fresh = { menu: { order: ["profiles", "devices"], hidden: [] } };
    expect(migrateLayouts(fresh)).toBe(fresh);
  });
});
