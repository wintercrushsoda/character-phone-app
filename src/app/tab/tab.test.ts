import { describe, expect, it } from "vitest";
import { tabTitle } from "./tab";

describe("탭 제목 (A2)", () => {
  it("폰 밖은 앱 이름만, 폰 안은 폰 이름 · 앱 이름", () => {
    expect(tabTitle(null, 0)).toBe("캐릭터 폰");
    expect(tabTitle("서하의 폰", 0)).toBe("서하의 폰 · 캐릭터 폰");
  });
  it("다른 탭을 보는 동안 온 답장 수를 앞에 붙인다", () => {
    expect(tabTitle("서하의 폰", 2)).toBe("(2) 서하의 폰 · 캐릭터 폰");
  });
});
