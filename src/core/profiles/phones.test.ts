import { createSampleData } from "@core/sample";
import type { AccountData, Pair, PairId, Phone, PhoneId } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  addPairToPhone,
  addPhone,
  createPairInPhone,
  movePairInPhone,
  PHONE_PALETTES,
  paletteOf,
  phonesOfPair,
  removePairFromPhone,
  removePhone,
  samePairs,
} from "./phones";
import { pairsInPhone, pairsNotInPhone } from "./view";

const NOW = new Date(2026, 11, 12, 21, 0).getTime();
let n = 0;
const sample = (): AccountData => createSampleData(NOW, () => `id${n++}`, ["서하", "도윤", "리아"]);
const first = (d: AccountData) => d.phones[0] as Phone;
const second = (d: AccountData) => d.phones[1] as Phone;

const newPair = (d: AccountData, id: string): Pair => {
  const base = d.pairs[0] as Pair;
  return { ...base, id: id as PairId, relationship: "", memory: "", greeting: "" };
};

describe("폰에 페어 담기·빼기·순서", () => {
  it("다른 폰의 페어를 담으면 맨 아래에 들어가고, 두 번 담기지 않는다", () => {
    const d = sample();
    const pair = second(d).pairIds[0] as PairId;
    const added = addPairToPhone(d, first(d).id, pair);
    expect(first(added).pairIds.at(-1)).toBe(pair);
    expect(phonesOfPair(added, pair)).toHaveLength(2);
    expect(addPairToPhone(added, first(d).id, pair)).toBe(added);
  });

  it("빼도 페어와 대화는 남는다", () => {
    const d = sample();
    const pair = first(d).pairIds[0] as PairId;
    const out = removePairFromPhone(d, first(d).id, pair);
    expect(first(out).pairIds).not.toContain(pair);
    expect(out.pairs.some((p) => p.id === pair)).toBe(true);
    expect(out.rooms).toEqual(d.rooms);
  });

  it("순서를 한 칸씩 옮기고, 끝에서는 그대로", () => {
    const d = addPairToPhone(sample(), "x" as PhoneId, "y" as PairId);
    const d2 = addPairToPhone(d, first(d).id, second(d).pairIds[0] as PairId);
    const [a, b] = first(d2).pairIds as [PairId, PairId];
    const moved = movePairInPhone(d2, first(d2).id, b, -1);
    expect(first(moved).pairIds).toEqual([b, a]);
    expect(movePairInPhone(moved, first(moved).id, b, -1)).toBe(moved);
  });

  it("새 페어는 폰에 담기면서 생긴다. 없는 폰이면 만들지 않는다", () => {
    const d = sample();
    const made = createPairInPhone(d, first(d).id, newPair(d, "p-new"));
    expect(made.pairs.at(-1)?.id).toBe("p-new");
    expect(first(made).pairIds.at(-1)).toBe("p-new");
    expect(createPairInPhone(d, "nope" as PhoneId, newPair(d, "p-2"))).toBe(d);
  });

  it("같은 캐릭터 × 나 페어를 찾는다", () => {
    const d = sample();
    const p = d.pairs[0] as Pair;
    expect(samePairs(d, p.characterId, p.personaId).map((x) => x.id)).toEqual([p.id]);
  });
});

describe("폰 만들기·지우기", () => {
  it("첫 페어가 없으면 폰을 만들지 않는다", () => {
    const d = sample();
    const phone: Phone = { ...first(d), id: "ph-new" as PhoneId, pairIds: [] };
    expect(addPhone(d, phone)).toBe(d);
  });

  it("새 페어와 함께 만들면 둘 다 생긴다", () => {
    const d = sample();
    const pair = newPair(d, "p-3");
    const phone: Phone = { ...first(d), id: "ph-new" as PhoneId, pairIds: [pair.id] };
    const made = addPhone(d, phone, pair);
    expect(made.phones.at(-1)?.pairIds).toEqual(["p-3"]);
    expect(made.pairs.some((p) => p.id === "p-3")).toBe(true);
  });

  it("폰을 지워도 페어와 대화는 남는다", () => {
    const d = sample();
    const out = removePhone(d, first(d).id);
    expect(out.phones).toHaveLength(d.phones.length - 1);
    expect(out.pairs).toBe(d.pairs);
    expect(out.messages).toBe(d.messages);
  });

  it("색 묶음을 알아본다", () => {
    const rose = PHONE_PALETTES[0];
    expect(rose && paletteOf(rose.colors)).toBe("rose");
    expect(paletteOf({ bg: "#000001", c1: "#000001", c2: "#000001", soft: "#000001" })).toBeNull();
  });
});

describe("폰의 페어 목록", () => {
  it("담긴 페어와 담을 수 있는 페어를 나눈다", () => {
    const d = sample();
    const inside = pairsInPhone(d, first(d).id, NOW);
    const outside = pairsNotInPhone(d, first(d).id, NOW);
    expect(inside.length + outside.length).toBe(d.pairs.length);
    expect(outside[0]?.otherPhones).toEqual([second(d).name]);
    expect(inside[0]?.rooms).toBeGreaterThan(0);
  });
});
