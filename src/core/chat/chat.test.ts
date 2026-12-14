import type { AccountData, Message, MessageId, PairId, Phone, Room, RoomId } from "@core/types";
import { describe, expect, it } from "vitest";
import { exportText } from "./export";
import {
  addMessage,
  addRoom,
  clearRoom,
  deleteMessages,
  markRoomRead,
  messagesOf,
  removeRoom,
  renameRoom,
} from "./ops";
import { chatRows, lastReplyIds, listFriends, listRooms, splitReply } from "./view";

const MIN = 60_000;
const NOW = new Date(2025, 11, 11, 21, 4).getTime();
const pairId = "p1" as PairId;
const room = (id: string, updatedAt: number, title = ""): Room => ({
  id: id as RoomId,
  pairId,
  title,
  updatedAt,
});
let n = 0;
const msg = (
  roomId: string,
  sender: Message["sender"],
  text: string,
  at: number,
  unread = false,
): Message => ({
  id: `m${n++}` as MessageId,
  roomId: roomId as RoomId,
  sender,
  text,
  photoIds: [],
  sentAt: at,
  unread,
  deleted: false,
});

function data(): AccountData {
  return {
    characters: [
      { id: "c1", name: "서하", photoId: null, profile: "", speechExamples: "", updatedAt: 0 },
    ],
    personas: [],
    pairs: [
      {
        id: pairId,
        characterId: "c1",
        personaId: "me",
        relationship: "",
        memory: "",
        greeting: "",
        initiative: "off",
        quietHours: null,
        startedAt: 0,
        updatedAt: 0,
      },
    ],
    phones: [],
    rooms: [room("r1", NOW - 3 * MIN), room("r2", NOW - 9 * 24 * 60 * MIN, "여행")],
    messages: [
      msg("r1", "me", "퇴근!", NOW - 40 * MIN),
      msg("r1", "character", "고생했어", NOW - 38 * MIN),
      msg("r1", "character", "저녁은?", NOW - 38 * MIN + 10_000),
      msg("r1", "character", "오늘 뭐 했어?", NOW - 3 * MIN, true),
      msg("r2", "character", "바다 가자", NOW - 9 * 24 * 60 * MIN),
    ],
  } as unknown as AccountData;
}

const phone = { pairIds: [pairId] } as unknown as Phone;

describe("친구 목록", () => {
  it("가장 최근 메시지와 안 읽은 수, 대화방 수를 보여 준다", () => {
    const [f] = listFriends(data(), phone, NOW);
    expect(f?.name).toBe("서하");
    expect(f?.last?.text).toBe("오늘 뭐 했어?");
    expect(f?.when).toBe("3분 전");
    expect(f?.unread).toBe(1);
    expect(f?.roomCount).toBe(2);
    expect(f?.roomId).toBe("r1");
  });
});

describe("대화방 목록", () => {
  it("최근 방이 위로, 오늘은 시각·지난날은 날짜", () => {
    const rows = listRooms(data(), pairId, NOW);
    expect(rows.map((r) => r.room.id)).toEqual(["r1", "r2"]);
    expect(rows[0]?.when).toBe("21:01");
    expect(rows[1]?.when).toBe("12월 2일");
  });
});

describe("말풍선 묶기", () => {
  it("같은 사람이 연달아 보낸 말은 한 묶음, 시각은 같은 분의 마지막에만 (E2)", () => {
    const rows = chatRows(messagesOf(data(), "r1" as RoomId));
    expect(rows[0]).toMatchObject({ kind: "day", label: "12월 11일 목요일" });
    const ms = rows.filter((r) => r.kind === "message");
    expect(ms.map((r) => [r.first, r.last])).toEqual([
      [true, true],
      [true, false],
      [false, false],
      [false, true],
    ]);
    expect(ms[1]?.time).toBe("");
    expect(ms[2]?.time).toBe("20:26");
    expect(ms[3]?.time).not.toBe("");
  });
});

describe("데이터 바꾸기", () => {
  it("방을 열면 읽음, 바뀐 게 없으면 그대로", () => {
    const d = markRoomRead(data(), "r1" as RoomId);
    expect(d.messages.some((m) => m.unread)).toBe(false);
    expect(markRoomRead(d, "r1" as RoomId)).toBe(d);
  });

  it("메시지를 넣으면 방이 최근으로 올라간다", () => {
    const d = addMessage(data(), msg("r2", "me", "좋아", NOW));
    expect(listRooms(d, pairId, NOW)[0]?.room.id).toBe("r2");
  });

  it("지운 메시지는 화면에서 빠진다", () => {
    const d0 = data();
    const id = d0.messages[0]?.id as MessageId;
    expect(messagesOf(deleteMessages(d0, [id]), "r1" as RoomId)).toHaveLength(3);
  });

  it("새 대화방은 첫 인사와 함께", () => {
    const d = addRoom(data(), room("r3", NOW), msg("r3", "character", "안녕", NOW));
    expect(messagesOf(d, "r3" as RoomId).map((m) => m.text)).toEqual(["안녕"]);
  });
});

describe("대화방 이름·비우기·지우기", () => {
  it("이름 바꾸기는 앞뒤 빈칸을 빼고, 같은 이름이면 그대로", () => {
    const d = data();
    const next = renameRoom(d, "r2" as RoomId, "  겨울 여행 ");
    expect(next.rooms.find((r) => r.id === "r2")?.title).toBe("겨울 여행");
    expect(renameRoom(d, "r2" as RoomId, "여행")).toBe(d);
    expect(renameRoom(d, "없음" as RoomId, "x")).toBe(d);
    const long = renameRoom(d, "r2" as RoomId, "가".repeat(25));
    expect(long.rooms.find((r) => r.id === "r2")?.title).toHaveLength(20);
  });
  it("비우면 방은 남고 메시지는 화면에서 빠진다", () => {
    const d = data();
    const next = clearRoom(d, "r1" as RoomId);
    expect(next.rooms).toHaveLength(d.rooms.length);
    expect(messagesOf(next, "r1" as RoomId)).toHaveLength(0);
    expect(clearRoom(next, "r1" as RoomId)).toBe(next);
  });
  it("지우면 방과 그 방 메시지가 빠지고, 마지막 방은 못 지운다", () => {
    const d = data();
    const next = removeRoom(d, "r1" as RoomId);
    expect(next.rooms.map((r) => r.id)).toEqual(["r2"]);
    expect(next.messages.some((m) => m.roomId === "r1")).toBe(false);
    expect(removeRoom(next, "r2" as RoomId)).toBe(next);
  });
});

describe("답장", () => {
  it("마지막 답장 = 내 마지막 말 뒤의 캐릭터 메시지들", () => {
    const ms = messagesOf(data(), "r1" as RoomId);
    expect(lastReplyIds(ms)).toHaveLength(3);
  });

  it("빈 줄마다 말풍선 하나", () => {
    expect(splitReply("헐 진짜?\n\n고생했어\n  \n쉬어")).toEqual(["헐 진짜?", "고생했어", "쉬어"]);
    expect(splitReply("한 줄\n바로 다음 줄")).toEqual(["한 줄\n바로 다음 줄"]);
  });
});

describe("내보내기", () => {
  it("날짜 줄과 [시각] 이름: 내용", () => {
    const text = exportText(messagesOf(data(), "r1" as RoomId).slice(0, 2), {
      me: "나",
      character: "서하",
      photo: "사진",
    });
    expect(text).toBe("--- 12월 11일 목요일 ---\n[20:24] 나: 퇴근!\n[20:26] 서하: 고생했어\n");
  });
});
