import { describe, expect, it } from "vitest";
import {
  addedChars,
  buildDraftPrompt,
  buildMergePrompt,
  buildNotesPrompt,
  cleanText,
  costLabel,
  EMPTY_DRAFT,
  estimateCost,
  estimateCostSplit,
  estimateSeconds,
  findCharacterName,
  limitTalks,
  mergeCharacterText,
  mergePairText,
  noteKey,
  parseDraft,
  readsDirect,
  readTalk,
  splitParts,
  suggestRange,
  timeLabel,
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

  it("캐릭터 이름은 머리말에서 먼저, 없으면 화자 이름에서 찾는다", () => {
    const titled = readTalk("a.txt", FILE);
    const spoken = readTalk("b.txt", "[민준]\n안녕\n\n[나]\n응\n\n[나]\n뭐해\n\n[민준]\n그냥");
    const plain = readTalk("붙여넣은 글", "둘은 바다에 갔다");
    if (!titled || !spoken || !plain) throw new Error("읽지 못함");
    expect(titled.nameFrom).toBe("title");
    expect(spoken.nameFrom).toBe("speaker");
    expect(findCharacterName([plain, spoken, titled])).toEqual({ name: "서하", from: "title" });
    expect(findCharacterName([plain, spoken])).toEqual({ name: "민준", from: "speaker" });
    expect(findCharacterName([plain])).toEqual({ name: "", from: "" });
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
  it("1차 모델과 같은 모델이면 바로 읽는다", () => {
    // 입력 (10만 + 1,500) × $4 + 출력 2,500 × $20
    expect(estimateCost("claude-opus-5-5", 100_000, 1)).toBeCloseTo(0.456);
    expect(estimateCost("gemini-3-pro", 100_000, 1)).toBeNull();
    expect(costLabel(0.584)).toEqual({ dollars: "$0.58", won: "약 850원" });
    expect(costLabel(0.001).dollars).toBe("$0.01 미만");
  });

  it("여럿이면 원문은 싼 모델이, 마지막 정리만 고른 모델이 한다", () => {
    const chars = 1_600_000;
    const split = estimateCost("claude-opus-5-5", chars, 20, "claude-haiku-5-5") ?? 0;
    const allOpus = estimateCost("claude-opus-5-5", chars, 20) ?? 0;
    // 160만 자 대화가 1달러 안쪽
    expect(split).toBeLessThan(1);
    expect(split * 10).toBeLessThan(allOpus);
    expect(estimateCost("claude-opus-5-5", chars, 20, "모르는-모델")).toBeNull();
  });

  it("짧은 대화도 원문은 싼 모델이 읽어서 10센트 아래", () => {
    const split = estimateCostSplit("claude-opus-5-5", 30_000, 1, "claude-haiku-5-5");
    expect(split?.read).toBeLessThan(0.01);
    expect((split?.read ?? 1) + (split?.merge ?? 1)).toBeLessThan(0.1);
    expect(readsDirect("claude-opus-5-5", 1, "claude-haiku-5-5")).toBe(false);
    expect(readsDirect("claude-haiku-5-5", 1, "claude-haiku-5-5")).toBe(true);
  });
});

describe("estimateSeconds", () => {
  it("함께 읽는 수만큼 나눠 세고, 분으로 보여 준다", () => {
    expect(estimateSeconds(1, true)).toBe(40);
    expect(estimateSeconds(1)).toBe(30 + 40);
    expect(estimateSeconds(20)).toBe(5 * 30 + 40);
    expect(timeLabel(45)).toBe("1분 안쪽");
    expect(timeLabel(210)).toBe("약 4분");
  });
});

describe("cleanText", () => {
  it("태그·코드·표·꾸밈 줄과 되풀이되는 긴 문단을 뺀다", () => {
    const status =
      "상태창 안내 문구가 이렇게 길게 매번 붙어서 나옵니다. 호감도와 장소가 함께 나와요.";
    const raw = [
      '<div class="box"><b>오늘</b> 바다에 갔다</div>',
      "```\nHP 100\n```",
      "| 호감도 | 80 |",
      "━━━━━━",
      "{{user}}",
      "",
      status,
      "",
      "응",
      "",
      status,
      "",
      "응",
    ].join("\n");
    const out = cleanText(raw);
    expect(out).toContain("오늘 바다에 갔다");
    expect(out).not.toMatch(/<|HP 100|호감도 \||━|\{\{/);
    expect(out.split(status).length - 1).toBe(1);
    expect(out.match(/응/g)?.length).toBe(2);
  });
});

describe("noteKey", () => {
  it("같은 묶음은 같은 열쇠, 하나라도 다르면 다른 열쇠", () => {
    const k = noteKey("haiku", "서하", "나", "본문");
    expect(noteKey("haiku", "서하", "나", "본문")).toBe(k);
    expect(noteKey("haiku", "서하", "나", "본문!")).not.toBe(k);
    expect(noteKey("opus", "서하", "나", "본문")).not.toBe(k);
  });
});

describe("suggestRange", () => {
  it("아주 긴 대화만 최근 2,000개를 권한다", () => {
    expect(suggestRange(3_000)).toBe("all");
    expect(suggestRange(7_655)).toBe(2_000);
  });
});

describe("limitTalks", () => {
  it("뒤쪽 N개 말만 남기고, 그냥 글은 그대로 둔다", () => {
    type Talk = NonNullable<ReturnType<typeof readTalk>>;
    const talk = readTalk("a.txt", FILE) as Talk;
    const paste = readTalk("붙여넣기", "장기기억 요약") as Talk;
    const out = limitTalks([paste, talk], 2);
    expect(out[0]).toBe(paste);
    expect(out[1]?.lines.length).toBe(2);
    expect(out[1]?.lines.at(-1)).toEqual(talk.lines.at(-1));
    expect(limitTalks([talk], "all")[0]?.lines.length).toBe(talk.lines.length);
  });
});

describe("buildNotesPrompt · buildMergePrompt", () => {
  it("1차는 묶음 하나만, 2차는 메모만 읽는다", () => {
    const notes = buildNotesPrompt({
      character: "서하",
      me: "나",
      part: "본문",
      index: 2,
      total: 5,
    });
    expect(notes.turns[0]?.text).toContain("[대화 기록 3 / 5]");
    expect(notes.system).not.toContain("지난 초안");
    const memo = { ...EMPTY_DRAFT, memory: ["바다에 감"] };
    const merge = buildMergePrompt({ character: "서하", me: "나", notes: [memo, memo] });
    expect(merge.turns[0]?.text).toContain("[메모 2 / 2]");
    expect(merge.turns[0]?.text).toContain("바다에 감");
    expect(merge.context).not.toBe("");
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
