import { createSampleData } from "@core/sample";
import type { AccountData, Message, MessageId, RoomId } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  buildInitiativePrompt,
  buildMemoPrompt,
  buildPrompt,
  buildSystem,
  buildTurns,
} from "./build";
import { HISTORY_LIMIT } from "./history";
import { findRepeatedPhrases } from "./repeats";

const NOW = new Date(2026, 11, 12, 23, 4).getTime();
let n = 0;
const sample = (): AccountData => createSampleData(NOW, () => `id${n++}`, ["서하", "도윤", "리아"]);

const msg = (sender: Message["sender"], text: string, extra: Partial<Message> = {}): Message => ({
  id: `m${n++}` as MessageId,
  roomId: "r" as RoomId,
  sender,
  text,
  photoIds: [],
  sentAt: n,
  unread: false,
  deleted: false,
  ...extra,
});

describe("buildSystem", () => {
  it("캐릭터·나·관계 설정과 답장 규칙이 들어가고, 빈 칸은 빠진다", () => {
    const data = sample();
    const pair = data.pairs[0];
    if (!pair) throw new Error("예시 페어가 없어요");
    const character = data.characters.find((c) => c.id === pair.characterId);
    const text = buildSystem(data, pair.id);
    expect(text).toContain(`"${character?.name}"`);
    expect(text).toContain(character?.profile.trim().slice(0, 10));
    expect(text).toContain("빈 줄");
    // 예시 "나"는 설정이 비어 있어서 그 제목은 들어가지 않는다
    expect(text).not.toContain("[대화 상대:");
    // 같은 페어면 매번 같은 글 (AI 회사 쪽 저장(캐시)이 맞으려면 바뀌지 않아야 한다)
    expect(buildSystem(data, pair.id)).toBe(text);
  });

  it("행동 묘사(C-14): 기본은 허용하고, 끈 페어는 말만 쓰게 한다", () => {
    const data = sample();
    const pair = data.pairs[0];
    if (!pair) throw new Error("예시 페어가 없어요");
    expect(buildSystem(data, pair.id)).toContain("*별표*");
    pair.actions = false;
    expect(buildSystem(data, pair.id)).toContain("행동 묘사·이름표");
    expect(buildSystem(data, pair.id)).not.toContain("*별표*");
  });
});

describe("buildTurns", () => {
  it("연달아 보낸 말풍선은 합치고, 지운 메시지는 빼고, 처음과 끝은 user로 맞춘다", () => {
    const turns = buildTurns([
      msg("character", "안녕"),
      msg("character", "뭐 해?"),
      msg("me", "그냥"),
      msg("me", "지운 말", { deleted: true }),
      msg("me", "누워 있어"),
      msg("me", "", { photoIds: ["p1"] }),
      msg("character", "나도"),
    ]);
    expect(turns).toEqual([
      { role: "user", text: "(대화방을 열었어요)" },
      { role: "assistant", text: "안녕\n\n뭐 해?" },
      { role: "user", text: "그냥\n누워 있어\n(사진)", photoIds: ["p1"] },
      { role: "assistant", text: "나도" },
      { role: "user", text: "(이어서 보내 주세요)" },
    ]);
  });

  it("보이지 않는 상황 안내는 괄호로 넣고, 오래된 메시지는 잘라 낸다", () => {
    expect(buildTurns([msg("system", "비가 온다"), msg("me", "우산 있어?")])).toEqual([
      { role: "user", text: "(상황: 비가 온다)\n우산 있어?" },
    ]);
    const many = Array.from({ length: HISTORY_LIMIT + 5 }, (_, i) =>
      msg(i % 2 ? "character" : "me", `${i}`),
    );
    const turns = buildTurns(many);
    expect(turns.length).toBeLessThanOrEqual(HISTORY_LIMIT + 2);
    expect(turns.some((t) => t.text === "0")).toBe(false);
  });
});

describe("buildPrompt", () => {
  it("지금 시각을 따로 붙인다", () => {
    const data = sample();
    const pair = data.pairs[0];
    const room = data.rooms.find((r) => r.pairId === pair?.id);
    if (!pair || !room) throw new Error("예시 대화방이 없어요");
    const p = buildPrompt(data, pair.id, room.id, NOW);
    expect(p.context).toBe("[지금: 12월 12일 토요일 23:04]");
    expect(p.turns[0]?.role).toBe("user");
    expect(p.turns[p.turns.length - 1]?.role).toBe("user");
  });
});

describe("메모 보여 주기 (X-03)", () => {
  it("지시문은 대화와 같고, 메모 한 장만 user로 보낸다", () => {
    let n = 0;
    const d = createSampleData(Date.now(), () => `id${n++}`);
    const pairId = d.pairs[0]?.id;
    if (!pairId) throw new Error("예시 페어 없음");
    const p = buildMemoPrompt(d, pairId, { title: "생일 선물", body: "필름 카메라" }, Date.now());
    expect(p.system).toBe(buildSystem(d, pairId));
    expect(p.turns).toHaveLength(1);
    expect(p.turns[0]?.text).toContain("[메모 제목] 생일 선물");
    expect(p.turns[0]?.text).toContain("필름 카메라");
  });
});

describe("buildInitiativePrompt", () => {
  it("캐릭터 말로 끝난 대화 뒤에 '먼저 말 걸 차례' 상황을 붙인다", () => {
    const data = sample();
    const pair = data.pairs[0];
    const room = data.rooms.find((r) => r.pairId === pair?.id);
    if (!pair || !room) throw new Error("예시 페어가 없어요");
    data.messages = [
      { ...msg("me", "잘 자"), roomId: room.id },
      { ...msg("character", "응 너도"), roomId: room.id },
    ];
    const p = buildInitiativePrompt(data, pair.id, room.id, NOW, {
      kind: "lull",
      quietFor: 3_600_000 * 3,
    });
    const last = p.turns[p.turns.length - 1];
    expect(last?.role).toBe("user");
    expect(last?.text).toContain("3시간");
    expect(last?.text).not.toContain("이어서 보내");
    expect(p.system).toBe(buildSystem(data, pair.id));
  });
});

describe("findRepeatedPhrases (말버릇 반복)", () => {
  const talk = (...replies: string[]) =>
    replies.flatMap((r) => [msg("me", "응"), msg("character", r)]);

  it("여러 답장에 되풀이된 표현을 찾고, 긴 표현 안의 짧은 표현은 빼고, ㅋㅋ는 세지 않는다", () => {
    const found = findRepeatedPhrases(
      talk(
        "아 진짜 귀엽네 ㅋㅋ",
        "아 진짜? 오늘 뭐 먹었어 ㅋㅋ",
        "그건 좀 웃기다 ㅋㅋ",
        "아 진짜! 나도 갈래 ㅋㅋ",
      ),
    );
    expect(found).toEqual(["아 진짜"]);
  });

  it("한 답장 안에서 여러 번 나온 것은 한 번으로 세고, 답장이 적으면 아무것도 내지 않는다", () => {
    expect(findRepeatedPhrases(talk("아 진짜 아 진짜 아 진짜", "응"))).toEqual([]);
  });

  it("되풀이가 있으면 답장 끝 안내(context)에만 붙고 지시문(system)은 그대로다", () => {
    const data = sample();
    const pair = data.pairs[0];
    if (!pair) throw new Error("예시 페어가 없어요");
    const roomId = data.messages[0]?.roomId ?? ("r" as RoomId);
    const before = buildPrompt(data, pair.id, roomId, NOW);
    for (const r of ["흐음~ 그렇구나", "흐음~ 그렇구나 알겠어", "흐음~ 그렇구나 내일 봐"]) {
      data.messages.push(msg("me", "응", { roomId, sentAt: NOW + n }));
      data.messages.push(msg("character", r, { roomId, sentAt: NOW + n }));
    }
    const after = buildPrompt(data, pair.id, roomId, NOW);
    expect(after.system).toBe(before.system);
    expect(after.context).toContain('"흐음~ 그렇구나"');
  });
});
