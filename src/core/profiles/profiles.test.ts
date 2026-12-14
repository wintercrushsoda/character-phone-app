import { createSampleData } from "@core/sample";
import type { AccountData, Character, CharacterId, Persona, PersonaId } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  pairsOfCharacter,
  removeCharacter,
  removePair,
  removePersona,
  saveCharacter,
  savePair,
  savePersona,
} from "./ops";
import {
  colorsOfCharacter,
  hourLabel,
  listCharacters,
  listPersonas,
  pairLinksOfPersona,
  speechLines,
} from "./view";

const NOW = new Date(2026, 11, 12, 21, 0).getTime();
let n = 0;
const sample = (): AccountData => createSampleData(NOW, () => `id${n++}`, ["서하", "도윤", "리아"]);

const lonely = (id: string, name: string): Character => ({
  id: id as CharacterId,
  name,
  photoId: null,
  profile: "",
  speechExamples: "",
  updatedAt: NOW,
});

describe("캐릭터·나 만들기와 고치기", () => {
  it("새 캐릭터는 맨 뒤에, 같은 번호면 그 자리에서 바뀐다", () => {
    const d = sample();
    const added = saveCharacter(d, lonely("c-new", "하람"));
    expect(added.characters.at(-1)?.name).toBe("하람");
    const first = d.characters[0] as Character;
    const renamed = saveCharacter(added, { ...first, name: "서하나" });
    expect(renamed.characters[0]?.name).toBe("서하나");
    expect(renamed.characters).toHaveLength(added.characters.length);
  });

  it("나도 같은 방법으로", () => {
    const d = sample();
    const me = d.personas[0] as Persona;
    const next = savePersona(d, { ...me, profile: "25살 디자이너" });
    expect(next.personas[0]?.profile).toBe("25살 디자이너");
    const added = savePersona(next, { ...me, id: "p-new" as PersonaId, name: "유진" });
    expect(listPersonas(added).map((r) => r.name)).toEqual(["나", "유진"]);
  });
});

describe("지우기", () => {
  it("페어가 쓰는 캐릭터·나는 지우지 않는다", () => {
    const d = sample();
    const c = d.characters[0] as Character;
    expect(removeCharacter(d, c.id)).toBe(d);
    expect(removePersona(d, (d.personas[0] as Persona).id)).toBe(d);
  });

  it("아무 페어에도 없으면 지운다", () => {
    const d = saveCharacter(sample(), lonely("c-new", "하람"));
    const next = removeCharacter(d, "c-new" as CharacterId);
    expect(next.characters.some((c) => c.id === "c-new")).toBe(false);
  });

  it("페어를 지우면 대화방·메시지·폰 칸도 같이 지우고, 캐릭터와 나는 남는다", () => {
    const d = sample();
    const pair = d.pairs[0];
    if (!pair) throw new Error("예시 페어가 없다");
    const next = removePair(d, pair.id);
    expect(next.pairs.some((p) => p.id === pair.id)).toBe(false);
    expect(next.rooms.some((r) => r.pairId === pair.id)).toBe(false);
    const roomIds = new Set(d.rooms.filter((r) => r.pairId === pair.id).map((r) => r.id));
    expect(next.messages.some((m) => roomIds.has(m.roomId))).toBe(false);
    expect(next.phones.some((ph) => ph.pairIds.includes(pair.id))).toBe(false);
    expect(next.characters).toHaveLength(d.characters.length);
    // 이제 그 캐릭터는 지울 수 있다
    expect(pairsOfCharacter(next, pair.characterId)).toHaveLength(0);
  });

  it("없는 페어를 고치거나 지우면 그대로", () => {
    const d = sample();
    const pair = d.pairs[0];
    if (!pair) throw new Error("예시 페어가 없다");
    expect(savePair(d, { ...pair, id: "nope" as typeof pair.id })).toBe(d);
    expect(removePair(d, "nope" as typeof pair.id)).toBe(d);
    expect(savePair(d, { ...pair, greeting: "안녕" }).pairs[0]?.greeting).toBe("안녕");
  });
});

describe("목록과 페어 링크", () => {
  it("캐릭터 줄: 설정 첫 줄, 페어 수, 담긴 폰 색", () => {
    const d = sample();
    const c = d.characters[0] as Character;
    const withNote = saveCharacter(d, { ...c, profile: "\n  26살 편집자\n비 오는 날을 좋아함" });
    const row = listCharacters(withNote)[0];
    expect(row?.note).toBe("26살 편집자");
    expect(row?.pairCount).toBe(1);
    expect(row?.colors?.soft).toBe("#F0CDD8");
    expect(colorsOfCharacter(saveCharacter(d, lonely("x", "하람")), "x" as CharacterId)).toBe(null);
  });

  it("나로 대화하는 페어 링크: 이름 × 나, 폰 이름, D+", () => {
    const d = sample();
    const links = pairLinksOfPersona(d, (d.personas[0] as Persona).id, NOW);
    expect(links.map((l) => l.title)).toEqual(["서하 × 나", "도윤 × 나", "리아 × 나"]);
    expect(links[0]?.phoneName).toBe("서하의 휴대폰");
    expect(links[0]?.days).toBe(214);
  });
});

describe("글자 계산", () => {
  it("말투 예시는 빈 줄을 빼고 한 줄에 한 말풍선", () => {
    expect(speechLines(" 밥은 먹었어?\n\n  비 온다 \n")).toEqual(["밥은 먹었어?", "비 온다"]);
    expect(speechLines("")).toEqual([]);
  });

  it("시각 이름", () => {
    expect([0, 1, 8, 10, 12, 15, 19, 23].map(hourLabel)).toEqual([
      "밤 12시",
      "새벽 1시",
      "아침 8시",
      "오전 10시",
      "낮 12시",
      "오후 3시",
      "저녁 7시",
      "밤 11시",
    ]);
  });
});
