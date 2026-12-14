import type { PhoneColors } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  blurPx,
  dragFit,
  fitOf,
  fitStyle,
  lookName,
  lookOf,
  photoWallKey,
  wallpaperOf,
} from "./wallpaper";

const MINE: PhoneColors = { bg: "#111111", c1: "#222222", c2: "#333333", soft: "#444444" };

describe("배경 고르기 (P-07)", () => {
  it("예전 폰은 지금 배경 그대로: 폰 색 물방울, 바깥은 홈을 따라감, 흐림 50% = 40px", () => {
    const w = wallpaperOf({ colors: MINE });
    expect(w.lock).toEqual({ kind: "blob", colors: MINE, paletteId: null });
    expect(w.outside).toBe(w.home);
    expect(w.ownOutside).toBe(false);
    expect(blurPx(w.blur)).toBe(40);
  });
  it("잠금·홈을 따로 고르고, 바깥도 따로 고를 수 있다", () => {
    const w = wallpaperOf({
      colors: MINE,
      wallpaper: { lock: "grad:sea", home: "solid:ink", outside: "grad:rose", blur: 100 },
    });
    expect(w.lock.kind).toBe("grad");
    expect(w.lock.colors.soft).toBe("#C9D6F0");
    expect(w.home.paletteId).toBe("ink");
    expect(w.outside.paletteId).toBe("rose");
    expect(w.ownOutside).toBe(true);
    expect(blurPx(w.blur)).toBe(80);
  });
  it("모르는 이름은 폰 색 물방울, 흐림은 0~100 안으로", () => {
    expect(lookOf("star:moon", MINE).paletteId).toBeNull();
    expect(wallpaperOf({ colors: MINE, wallpaper: { blur: 300, outside: "same" } }).blur).toBe(100);
    expect(lookName(lookOf("grad:sea", MINE))).toBe("그러데이션 · 밤바다");
  });
  it("내 사진 배경은 폰 색 그대로, 이름은 내 사진", () => {
    const w = wallpaperOf({ id: "ph", colors: MINE, wallpaper: { lock: photoWallKey("x1") } });
    expect(w.lock).toMatchObject({ kind: "photo", photo: { phoneId: "ph", id: "x1" } });
    expect(lookName(w.lock)).toBe("내 사진");
    expect(w.home.kind).toBe("blob");
  });
});

describe("내 사진 자리 맞추기 (K3)", () => {
  it("저장된 자리를 다듬는다: 없으면 가운데, 확대는 1~3", () => {
    expect(fitOf(undefined)).toEqual({ x: 0.5, y: 0.5, z: 1 });
    expect(fitOf({ x: 2, y: -1, z: 9 })).toEqual({ x: 1, y: 0, z: 3 });
  });
  it("잠금·홈 자리를 따로 읽는다", () => {
    const w = wallpaperOf({
      id: "ph",
      colors: MINE,
      wallpaper: {
        lock: photoWallKey("a"),
        home: photoWallKey("a"),
        lockFit: { x: 0.2, y: 0.5, z: 1.5 },
      },
    });
    expect(w.lock.photo?.fit).toEqual({ x: 0.2, y: 0.5, z: 1.5 });
    expect(w.home.photo?.fit).toEqual({ x: 0.5, y: 0.5, z: 1 });
  });
  it("CSS: 고른 점 기준으로 키운다", () => {
    expect(fitStyle({ x: 0.25, y: 0.5, z: 2 })).toEqual({
      objectPosition: "25% 50%",
      transformOrigin: "25% 50%",
      transform: "scale(2)",
    });
    expect(fitStyle({ x: 0.5, y: 0.5, z: 1 }).transform).toBeUndefined();
  });
  it("끌기: 가로 사진을 오른쪽으로 끌면 왼쪽이 보이고, 남는 쪽이 없으면 그대로", () => {
    // 칸 100×200, 사진 400×200 → 꽉 채우면 400×200, 가로로 300 남음
    const f = dragFit({ x: 0.5, y: 0.5, z: 1 }, { w: 100, h: 200 }, { w: 400, h: 200 }, 30, 50);
    expect(f.x).toBeCloseTo(0.4);
    expect(f.y).toBe(0.5);
    expect(dragFit(f, { w: 100, h: 200 }, { w: 400, h: 200 }, 9999, 0).x).toBe(0);
  });
});

describe("바깥 배경에 내 사진 (K4)", () => {
  it("photo:번호를 고르면 그 사진, 모르는 값이면 홈을 따라간다", () => {
    const w = wallpaperOf({ id: "ph", colors: MINE, wallpaper: { outside: photoWallKey("o1") } });
    expect(w.ownOutside).toBe(true);
    expect(w.outside).toMatchObject({ kind: "photo", photo: { phoneId: "ph", id: "o1" } });
    const bad = wallpaperOf({ id: "ph", colors: MINE, wallpaper: { outside: "zzz:none" } });
    expect(bad.ownOutside).toBe(false);
    expect(bad.outside).toBe(bad.home);
  });
});
