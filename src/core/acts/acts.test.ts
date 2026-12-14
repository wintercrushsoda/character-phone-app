import { describe, expect, it } from "vitest";
import { actsOn, plainActs, splitActs } from "./acts";

describe("행동 묘사 (C-14)", () => {
  it("별표 부분을 몸짓 조각으로 나누고, 끄면 빼고 말만 남긴다", () => {
    const t = "*웃으며* 그래 알았어 *손을 흔들며*";
    expect(splitActs(t, true)).toEqual([
      { text: "웃으며", act: true },
      { text: " 그래 알았어 ", act: false },
      { text: "손을 흔들며", act: true },
    ]);
    expect(splitActs(t, false)).toEqual([{ text: "그래 알았어", act: false }]);
    expect(plainActs("말 *끄덕* 끝", false)).toBe("말 끝");
    expect(plainActs("*끄덕* 응", true)).toBe("끄덕 응");
    // 별표 하나뿐이거나 줄을 넘으면 몸짓이 아니다
    expect(splitActs("2*3=6", true)).toEqual([{ text: "2*3=6", act: false }]);
    expect(splitActs("*몸짓만*", false)).toEqual([]);
  });
  it("칸이 없는 예전 페어는 켠 것으로 본다", () => {
    expect(actsOn({})).toBe(true);
    expect(actsOn({ actions: false })).toBe(false);
    expect(actsOn(undefined)).toBe(true);
  });
});
