import { describe, expect, it } from "vitest";
import {
  brightness,
  cleanIconText,
  ICON_GLYPHS,
  iconPhotoId,
  iconValue,
  parseIcon,
  toneOfBrightness,
  wallToneOf,
} from "./appIcons";

describe("앱 아이콘 바꾸기 (A1)", () => {
  it("그림은 16개, 이름이 겹치지 않는다", () => {
    expect(ICON_GLYPHS).toHaveLength(16);
    expect(new Set(ICON_GLYPHS.map(([id]) => id)).size).toBe(16);
  });

  it("저장 글자 ↔ 고른 아이콘", () => {
    for (const c of [
      { kind: "photo", photoId: "ph_1" },
      { kind: "glyph", glyph: "cat" },
      { kind: "text", text: "서하", color: 4 },
    ] as const) {
      expect(parseIcon(iconValue(c))).toEqual(c);
    }
  });

  it("예전 값(사진 번호)은 사진, 모르는 그림·잘못된 글자는 기본", () => {
    expect(parseIcon("abc123")).toEqual({ kind: "photo", photoId: "abc123" });
    expect(parseIcon("glyph:dragon")).toBeNull();
    expect(parseIcon("text:9:가")).toBeNull();
    expect(parseIcon("text:0:")).toBeNull();
    expect(parseIcon(undefined)).toBeNull();
  });

  it("글자는 2글자까지, 이모지 하나도 한 글자", () => {
    expect(cleanIconText("  메모장 ")).toBe("메모");
    expect(cleanIconText("👩‍❤️‍👨♡x")).toBe("👩‍❤️‍👨♡");
    expect(parseIcon("text:1:♡")).toEqual({ kind: "text", text: "♡", color: 1 });
  });

  it("사진을 쓰는 아이콘만 사진 번호가 있다", () => {
    expect(iconPhotoId("p1")).toBe("p1");
    expect(iconPhotoId("glyph:star")).toBeNull();
  });
});

describe("wallToneOf", () => {
  it("기본 색 묶음(어두운 색)은 어두운 배경", () => {
    const rose = { bg: "#5A2A3C", c1: "#A24C67", c2: "#2C141E" };
    expect(wallToneOf("blob", rose)).toBe("dark");
    expect(wallToneOf("grad", rose)).toBe("dark");
    expect(wallToneOf("solid", rose)).toBe("dark");
  });
  it("밝은 색이면 밝은 배경", () => {
    const pale = { bg: "#F3E4EC", c1: "#FFFFFF", c2: "#E3C6E0" };
    expect(wallToneOf("blob", pale)).toBe("light");
    expect(wallToneOf("solid", pale)).toBe("light");
    expect(toneOfBrightness(brightness("#FFE7A8"))).toBe("light");
    expect(brightness("이상한 값")).toBe(0);
  });
});
