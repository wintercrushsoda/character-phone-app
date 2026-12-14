import { createSampleData } from "@core/sample";
import type { AccountData, Message } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  applyRecords,
  diffScope,
  fromRecords,
  keyOf,
  recordsFor,
  scopeOf,
  toRecords,
} from "./records";

let n = 0;
const sample = (): AccountData =>
  createSampleData(1_700_000_000_000, () => `id${n++}`, ["서하", "도윤", "리아"]);

describe("기록 바꾸기", () => {
  it("계정 데이터 → 기록 → 계정 데이터가 같다", () => {
    const data = sample();
    const back = fromRecords(toRecords(data));
    expect(back.phones.map((p) => p.id)).toEqual(data.phones.map((p) => p.id));
    expect(back.characters).toEqual(data.characters);
    expect(back.pairs).toEqual(data.pairs);
    expect(new Set(back.messages.map((m) => m.id))).toEqual(
      new Set(data.messages.map((m) => m.id)),
    );
    expect(back.rooms.length).toBe(data.rooms.length);
  });

  it("목록 순서는 순서 기록을 따른다", () => {
    const data = sample();
    const map = toRecords(data);
    const reversed = [...data.phones].reverse().map((p) => p.id);
    map.set(keyOf.order("phones"), reversed);
    expect(fromRecords(map).phones.map((p) => p.id)).toEqual(reversed);
  });

  it("지운 페어의 대화는 버린다", () => {
    const data = sample();
    const map = toRecords(data);
    const pair = data.pairs[0];
    if (!pair) throw new Error("예시 페어가 없어요");
    map.delete(keyOf.item("pairs", pair.id));
    const back = fromRecords(map);
    expect(back.rooms.some((r) => r.pairId === pair.id)).toBe(false);
  });
});

describe("바뀐 기록 찾기", () => {
  it("페어 대화: 새 메시지와 지운 메시지만 낸다", () => {
    const data = sample();
    const map = toRecords(data);
    const pair = data.pairs[0];
    const room = data.rooms.find((r) => r.pairId === pair?.id);
    if (!pair || !room) throw new Error("예시가 없어요");
    const old = data.messages.filter((m) => m.roomId === room.id);
    const added: Message = { ...(old[0] as Message), id: "new1" as Message["id"], text: "안녕" };
    const next = recordsFor.pairChat(pair.id, [room], [...old.slice(1), added]);
    const changes = diffScope(map, scopeOf.pairChat(pair.id), next);
    expect(changes).toContainEqual({ key: keyOf.message(pair.id, "new1"), value: added });
    expect(changes).toContainEqual({
      key: keyOf.message(pair.id, (old[0] as Message).id),
      value: null,
    });
    expect(changes).toHaveLength(2);
  });

  it("다른 페어의 기록은 지우지 않는다", () => {
    const data = sample();
    const map = toRecords(data);
    const [a] = data.pairs;
    if (!a) throw new Error("예시가 없어요");
    const changes = diffScope(map, scopeOf.pairChat(a.id), new Map());
    expect(changes.every((c) => c.key.includes(a.id))).toBe(true);
  });

  it("폰 하나만 고치면 그 폰 기록 하나", () => {
    const data = sample();
    const map = toRecords(data);
    const phone = { ...(data.phones[0] as AccountData["phones"][number]), name: "새 이름" };
    const changes = diffScope(map, scopeOf.phone(phone.id), recordsFor.phone(phone));
    expect(changes).toEqual([{ key: keyOf.item("phones", phone.id), value: phone }]);
  });
});

describe("받은 기록 넣기", () => {
  it("아직 못 보낸 내 변경은 덮지 않는다", () => {
    const map = new Map<string, unknown>([
      ["character:a", { id: "a", name: "내 것" }],
      ["character:b", { id: "b", name: "옛것" }],
    ]);
    const next = applyRecords(
      map,
      [
        { key: "character:a", value: { id: "a", name: "남의 것" } },
        { key: "character:b", value: null },
      ],
      new Set(["character:a"]),
    );
    expect(next.get("character:a")).toEqual({ id: "a", name: "내 것" });
    expect(next.has("character:b")).toBe(false);
  });
});
