import { describe, expect, it } from "vitest";
import { resolveTheme } from "./mode";

describe("resolveTheme", () => {
  it("자동이면 기기 설정을 따른다", () => {
    expect(resolveTheme("auto", true)).toBe("light");
    expect(resolveTheme("auto", false)).toBe("dark");
  });
  it("밝게·어둡게는 기기 설정과 상관없다", () => {
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
  });
});
