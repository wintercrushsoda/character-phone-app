import { describe, expect, it } from "vitest";
import {
  addedChars,
  buildDraftPrompt,
  costLabel,
  EMPTY_DRAFT,
  estimateCost,
  mergeCharacterText,
  mergePairText,
  parseDraft,
  readTalk,
  splitParts,
} from "./index";

const FILE = [
  "﻿# 서하 대화 기록",
  "# 추출일: 2026. 12. 14. 오후 3:05:00",
  "# 메시지 수: 4",
  "",
  "[서하]",
  "왔어? 오늘 좀 늦었네.",
  "",
  "[나]",
  "응 미안",
  "",
  "-----",
  "",
  "[서하]",
  "괜찮아.",
  "",
  "[메모]",
  "이건 본문이야",
  "",
  "[나]",
  "고마워",
  "",
].join("\r\n");

describe("readTalk", () => {
  it("추출 도구 .txt를 말마다 나누고 누가 캐릭터인지 안다", () => {
    const t = readTalk("a.txt", FILE);
    expect(t?.characterName).toBe("서하");
    expect(t?.meName).toBe("나");
    expect(t?.lines).toEqual([
      { who: "character", text: "왔어? 오늘 좀 늦었네." },
      { who: "me", text: "응 미안" },
      // 본문 속 [메모] 줄은 말의 시작이 아니다
      { who: "character", text: "괜찮아.\n\n[메모]\n이건 본문이야" },
      { who: "me", text: "고마워" },
    ]);
  });

  it("제목이 없으면 '나'가 아닌 쪽이 캐릭터", () => {
    const t = readTalk("b.txt", "[민준]\n안녕\n\n[나]\n응\n\n[나]\n뭐해\n\n[민준]\n그냥");
    expect(t?.characterName).toBe("민준");
    expect(t?.lines.map((l) => l.who)).toEqual(["character", "me", "me", "character"]);
  });

  it("대화 기록 모양이 아니면 글 그대로 둔다", () => {
    const t = readTalk("붙여넣은 글", "  서하는 주인공을 좋아한다.\n둘은 바다에 갔다.  ");
    expect(t?.lines).toEqual([]);
    expect(t?.plain).toBe("서하는 주인공을 좋아한다.\n둘은 바다에 갔다.");
    expect(t?.chars).toBe(t?.plain.length);
  });

  it("빈 글은 null", () => {
    expect(readTalk("x", " \n﻿ ")).toBeNull();
  });
});

describe("splitParts", () => {
  it("이 앱의 이름을 붙이고, 말 중간에서 자르지 않는다", () => {
    const t = readTalk("a.txt", FILE);
    if (!t) throw new Error("읽지 못함");
    const parts = splitParts([t], { character: "서하", me: "지유" }, 30);
    expect(parts[0]).toBe("서하: 왔어? 오늘 좀 늦었네.\n\n지유: 응 미안");
    expect(parts.join("\n\n")).toContain("지유: 고마워");
  });

  it("너무 긴 말은 그 말만 자른다", () => {
    const parts = splitParts(
      [readTalk("p", "가".repeat(25)) as never],
      { character: "a", me: "b" },
      10,
    );
    expect(parts.map((p) => p.length)).toEqual([10, 10, 5]);
  });
});

describe("estimateCost", () => {
  it("모델 값으로 어림하고, 모르는 모델은 null", () => {
    // 입력 (10만 + 3천×2) × $4 + 출력 8천 × $20
    expect(estimateCost("claude-opus-5-5", 100_000, 2)).toBeCloseTo(0.584);
    expect(estimateCost("gemini-3-pro", 100_000, 2)).toBeNull();
    expect(costLabel(0.584)).toEqual({ dollars: "$0.58", won: "약 850원" });
    expect(costLabel(0.001).dollars).toBe("$0.01 미만");
  });
});

describe("parseDraft", () => {
  it("앞뒤 말이 붙어도 JSON만 꺼내고, 이상한 값은 버린다", () => {
    const d = parseDraft(
      '여기요 ```json\n{"relationship":["  연인 사이 "],"memory":["바다에 감","바다에 감",3],"speech":"x"}\n```',
    );
    expect(d).toEqual({
      relationship: ["연인 사이"],
      memory: ["바다에 감"],
      personality: [],
      speech: [],
    });
    expect(parseDraft("JSON 없음")).toBeNull();
    expect(parseDraft("{깨진")).toBeNull();
  });
});

describe("buildDraftPrompt", () => {
  it("지난 초안과 몇 번째 묶음인지 함께 보낸다", () => {
    const p = buildDraftPrompt({
      character: "서하",
      me: "지유",
      part: "서하: 안녕",
      index: 1,
      total: 3,
      draft: { ...EMPTY_DRAFT, memory: ["바다에 감"] },
    });
    expect(p.system).toContain('"서하"(캐릭터)');
    expect(p.turns[0]?.text).toContain("[대화 기록 2 / 3]\n서하: 안녕");
    expect(p.turns[0]?.text).toContain("바다에 감");
    expect(p.context.trim()).not.toBe("");
  });
});

describe("merge", () => {
  const now = { relationship: "친구", memory: "" };
  it("덧붙이기는 뒤에 잇고, 바꾸기는 고른 줄이 있는 칸만 바꾼다", () => {
    expect(mergePairText(now, { relationship: ["연인"], memory: ["바다"] }, "append")).toEqual({
      relationship: "친구\n연인",
      memory: "바다",
    });
    expect(mergePairText(now, { relationship: [], memory: ["바다"] }, "replace")).toEqual({
      relationship: "친구",
      memory: "바다",
    });
  });

  it("캐릭터 글은 늘 이어 붙이고, 늘어난 글자를 센다", () => {
    expect(
      mergeCharacterText(
        { profile: "다정함\n", speechExamples: "" },
        { personality: ["장난꾸러기"], speech: ["왔어?"] },
      ),
    ).toEqual({ profile: "다정함\n장난꾸러기", speechExamples: "왔어?" });
    expect(addedChars({ ...EMPTY_DRAFT, memory: ["바다", "산"] })).toBe(5);
  });
});
