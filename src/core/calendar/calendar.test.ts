import type { AccountData, Message, MessageId, PairId, Phone, RoomId } from "@core/types";
import { describe, expect, it } from "vitest";
import { countByDay, makeMonth, monthOf, shiftMonth } from "./month";
import { dayRooms, phoneTalk } from "./phone";

describe("달력", () => {
  it("2026년 12월은 화요일에 시작하고 31일까지", () => {
    const m = makeMonth(2026, 12);
    expect(m.lead).toBe(1);
    expect(m.days).toHaveLength(31);
    expect(m.days[0]?.col).toBe(1);
    expect(m.days[5]?.col).toBe(6); // 6일 일요일
  });
  it("윤년 2월, 해 넘기기", () => {
    expect(makeMonth(2028, 2).days).toHaveLength(29);
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toMatchObject({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toMatchObject({ year: 2025, month: 12 });
  });
  it("날마다 개수를 그날 0시로 묶는다", () => {
    const a = new Date(2026, 11, 11, 9).getTime();
    const b = new Date(2026, 11, 11, 23, 59).getTime();
    const c = new Date(2026, 11, 12, 0, 1).getTime();
    const map = countByDay([a, b, c]);
    expect(map.get(new Date(2026, 11, 11).getTime())).toBe(2);
    expect(map.get(new Date(2026, 11, 12).getTime())).toBe(1);
    expect(monthOf(c)).toMatchObject({ year: 2026, month: 12 });
  });
});

describe("달력 앱: 이 폰에서 나눈 말", () => {
  const at = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
  let n = 0;
  const msg = (roomId: string, sentAt: number, extra: Partial<Message> = {}): Message => ({
    id: `m${n++}` as MessageId,
    roomId: roomId as RoomId,
    sender: "me",
    text: "",
    photoIds: [],
    sentAt,
    unread: false,
    deleted: false,
    ...extra,
  });
  const phone = { pairIds: ["p1"] } as unknown as Phone;
  const data = {
    characters: [{ id: "c1", name: "서하" }],
    pairs: [{ id: "p1" as PairId, characterId: "c1" }],
    rooms: [
      { id: "r1", pairId: "p1", title: "", updatedAt: 0 },
      { id: "r2", pairId: "p1", title: "여행", updatedAt: 0 },
      { id: "rx", pairId: "다른 페어", title: "", updatedAt: 0 },
    ],
    messages: [
      msg("r1", at(10, 9)),
      msg("r1", at(10, 21)),
      msg("r2", at(10, 22)),
      msg("r1", at(11, 1), { deleted: true }),
      msg("r1", at(11, 2), { sender: "system" }),
      msg("rx", at(10, 9)),
    ],
  } as unknown as AccountData;

  it("이 폰 대화방만, 지운 것·안내는 빼고 센다", () => {
    const talk = phoneTalk(data, phone);
    expect(talk.byDay.get(at(10, 0))).toBe(3);
    expect(talk.byDay.get(at(11, 0))).toBeUndefined();
    expect(talk.first).toBe(at(10, 9));
  });
  it("그날 대화방별, 많은 방이 위로", () => {
    const rows = dayRooms(data, phone, phoneTalk(data, phone), at(10, 0), (t) => t || "기본");
    expect(rows.map((r) => [r.name, r.count])).toEqual([
      ["기본", 2],
      ["여행", 1],
    ]);
  });
});
