import type { Message, MessageId, Room, RoomId } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  HISTORY_LIMIT,
  historyStart,
  historyWindow,
  recapFor,
  recapPlan,
  withRecap,
} from "./history";

const many = (n: number): Message[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i}` as MessageId,
    roomId: "r" as RoomId,
    sender: i % 2 ? "character" : "me",
    text: `${i}`,
    photoIds: [],
    sentAt: i,
    unread: false,
    deleted: false,
  }));
const room = (extra: Partial<Room> = {}): Room =>
  ({ id: "r", pairId: "p", title: "", updatedAt: 0, ...extra }) as Room;

describe("지난 대화 창", () => {
  it("80개까지는 다 보내고, 넘으면 40개씩 한 번에 민다", () => {
    expect(historyStart(HISTORY_LIMIT)).toBe(0);
    expect(historyStart(81)).toBe(40);
    expect(historyStart(119)).toBe(40);
    expect(historyStart(120)).toBe(80);
  });
  it("창의 맨 앞은 40개 동안 그대로다 (캐시가 깨지지 않게)", () => {
    const firsts = new Set([90, 95, 100, 110, 119].map((n) => historyWindow(many(n)).kept[0]?.id));
    expect(firsts.size).toBe(1);
  });
  it("창 밖으로 나간 마지막 메시지 시각", () => {
    expect(historyWindow(many(50)).cutoffAt).toBeNull();
    expect(historyWindow(many(90)).cutoffAt).toBe(39);
  });
});

describe("지난 대화 요약", () => {
  it("창이 밀리기 10개 전부터 다음에 빠질 메시지를 미리 요약한다", () => {
    expect(recapPlan(many(69), room())).toBeNull();
    const plan = recapPlan(many(70), room());
    expect(plan?.add).toHaveLength(40);
    expect(plan?.upToAt).toBe(39);
  });
  it("이미 요약했으면 다시 하지 않고, 다음 번에는 앞선 요약에 이어 쓴다", () => {
    const r = withRecap(room(), "요약1", 39);
    expect(recapPlan(many(75), r)).toBeNull();
    const next = recapPlan(many(110), r);
    expect(next?.before).toBe("요약1");
    expect(next?.add.map((m) => m.sentAt)).toEqual(Array.from({ length: 40 }, (_, i) => 40 + i));
  });
  it("창 안 메시지까지 담은 요약은 아직 쓰지 않고 바로 전 요약을 쓴다", () => {
    const r = withRecap(withRecap(room(), "요약1", 39), "요약2", 79);
    expect(recapFor(r, null)).toBe("");
    expect(recapFor(r, 39)).toBe("요약1");
    expect(recapFor(r, 79)).toBe("요약2");
  });
});
