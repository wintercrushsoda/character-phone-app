import { describe, expect, it } from "vitest";
import { createSampleData, defaultPhoneName, STARTER_NAME } from "./sample";

describe("예시 데이터", () => {
  it("처음 설치하면 일반 이름 예시 폰 하나만 넣는다", () => {
    let n = 0;
    const d = createSampleData(0, () => `id${n++}`);
    expect(d.phones).toHaveLength(1);
    expect(d.characters[0]?.name).toBe(STARTER_NAME);
    expect(d.phones[0]?.name).toBe("캐릭터의 휴대폰");
  });

  it("폰 이름 기본값: 이름의 휴대폰, 이름이 없으면 휴대폰", () => {
    expect(defaultPhoneName("하늘")).toBe("하늘의 휴대폰");
    expect(defaultPhoneName("  ")).toBe("휴대폰");
  });
});
