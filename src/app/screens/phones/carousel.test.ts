import { describe, expect, it } from "vitest";
import { dragOffset, keyIndex, releaseIndex, rubber } from "./carousel";
import { computeLayout } from "./layout";

describe("넘기기", () => {
  it("가운데에서는 손의 0.6배만 따라온다", () => {
    expect(dragOffset(-100, 1, 3)).toBe(-60);
  });

  it("양 끝에서는 48px 넘게 끌리지 않는다", () => {
    expect(dragOffset(500, 0, 3)).toBeLessThan(48);
    expect(dragOffset(-500, 3, 3)).toBeGreaterThan(-48);
    expect(rubber(0)).toBe(0);
  });

  it("50px 넘게 끌거나 빠르게 튕기면 한 장 넘어간다", () => {
    expect(releaseIndex(1, -60, 0, 3)).toBe(2);
    expect(releaseIndex(1, 30, 0, 3)).toBe(1);
    expect(releaseIndex(1, 20, 0.9, 3)).toBe(0);
    expect(releaseIndex(3, -80, 0, 3)).toBe(3);
  });

  it("키보드 ← → Home End", () => {
    expect(keyIndex("ArrowRight", 0, 3)).toBe(1);
    expect(keyIndex("ArrowLeft", 0, 3)).toBe(0);
    expect(keyIndex("End", 0, 3)).toBe(3);
    expect(keyIndex("Home", 2, 3)).toBe(0);
    expect(keyIndex("a", 2, 3)).toBeNull();
  });
});

describe("카드 크기", () => {
  it("시안 기준 화면에서는 시안 크기", () => {
    expect(computeLayout(390, 844)).toMatchObject({
      wide: false,
      cardW: 296,
      cardH: 641,
      padLeft: 47,
    });
    expect(computeLayout(1440, 900)).toMatchObject({
      wide: true,
      cardW: 320,
      cardH: 692,
      padLeft: 560,
    });
  });

  it("좁은 화면에서는 폭에 맞춰 줄인다", () => {
    const l = computeLayout(320, 900);
    expect(l.cardW).toBe(226);
    expect(l.padLeft).toBe(47);
  });
});
