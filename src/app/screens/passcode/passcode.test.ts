import { describe, expect, it } from "vitest";
import { addDigit, checkEntry, nextSetup } from "./passcode";

describe("잠금 암호", () => {
  it("네 자리까지만 들어간다", () => {
    expect(addDigit("123", "4")).toBe("1234");
    expect(addDigit("1234", "5")).toBe("1234");
  });

  it("다 채우면 맞았는지 본다", () => {
    expect(checkEntry("041", "0412")).toBe("typing");
    expect(checkEntry("0412", "0412")).toBe("ok");
    expect(checkEntry("0413", "0412")).toBe("wrong");
  });

  it("정하기: 처음 → 한 번 더 → 같으면 끝, 다르면 처음부터", () => {
    expect(nextSetup("first", "", "2580")).toEqual({
      step: "again",
      first: "2580",
      mismatch: false,
    });
    expect(nextSetup("again", "2580", "2580")).toEqual({
      step: "done",
      first: "2580",
      mismatch: false,
    });
    expect(nextSetup("again", "2580", "1111")).toEqual({
      step: "first",
      first: "",
      mismatch: true,
    });
  });
});
