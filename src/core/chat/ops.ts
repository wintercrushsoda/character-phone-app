import type { AccountData, Message, MessageId, PairId, Room, RoomId } from "@core/types";

/**
 * 대화 데이터 바꾸기. 모두 원본을 고치지 않고 새 AccountData를 돌려준다.
 * 바뀐 것이 없으면 받은 그대로 돌려준다 (화면이 쓸데없이 다시 그려지지 않게).
 */

/** 메시지 하나를 넣고 그 대화방을 맨 위(최근)로 올린다 */
export function addMessage(data: AccountData, message: Message): AccountData {
  return {
    ...data,
    messages: [...data.messages, message],
    rooms: data.rooms.map((r) =>
      r.id === message.roomId ? { ...r, updatedAt: Math.max(r.updatedAt, message.sentAt) } : r,
    ),
  };
}

/** 대화방을 열면 캐릭터 메시지를 모두 읽음으로 */
export function markRoomRead(data: AccountData, roomId: RoomId): AccountData {
  if (!data.messages.some((m) => m.roomId === roomId && m.unread)) return data;
  return {
    ...data,
    messages: data.messages.map((m) =>
      m.roomId === roomId && m.unread ? { ...m, unread: false } : m,
    ),
  };
}

/** 지운 표시를 한다. 다른 기기에도 알려야 해서 바로 없애지 않는다 */
export function deleteMessages(data: AccountData, ids: readonly MessageId[]): AccountData {
  if (ids.length === 0) return data;
  const gone = new Set(ids);
  return {
    ...data,
    messages: data.messages.map((m) => (gone.has(m.id) ? { ...m, deleted: true } : m)),
  };
}

/** 새 대화방. 첫 인사가 있으면 같이 넣는다 */
export function addRoom(data: AccountData, room: Room, greeting?: Message): AccountData {
  const next = { ...data, rooms: [...data.rooms, room] };
  return greeting ? addMessage(next, greeting) : next;
}

/** 페어의 대화방. 최근에 말한 방이 위로 */
export function roomsOf(data: AccountData, pairId: PairId): Room[] {
  return data.rooms.filter((r) => r.pairId === pairId).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** 화면에 보이는 메시지 (지운 것·상황 안내 제외), 오래된 것부터 */
export function messagesOf(data: AccountData, roomId: RoomId): Message[] {
  return data.messages
    .filter((m) => m.roomId === roomId && !m.deleted && m.sender !== "system")
    .sort((a, b) => a.sentAt - b.sentAt);
}

/** 이 대화방이 어느 페어 것인지 */
export function pairIdOfRoom(data: AccountData, roomId: RoomId): PairId | undefined {
  return data.rooms.find((r) => r.id === roomId)?.pairId;
}

/** 대화방 이름 최대 글자 수 (시안 F5) */
export const ROOM_TITLE_MAX = 20;

/** 대화방 이름 바꾸기 (C-02). 앞뒤 빈칸은 빼고 20자까지. 빈 이름이면 기본 대화방으로 보인다 */
export function renameRoom(data: AccountData, roomId: RoomId, title: string): AccountData {
  const next = title.trim().slice(0, ROOM_TITLE_MAX).trim();
  const room = data.rooms.find((r) => r.id === roomId);
  if (!room || room.title === next) return data;
  return { ...data, rooms: data.rooms.map((r) => (r.id === roomId ? { ...r, title: next } : r)) };
}

/** 대화방 비우기 (C-12). 방은 남기고 메시지에만 지운 표시를 한다. 첫 인사 다시 넣기는 동작(actions)이 맡는다 */
export function clearRoom(data: AccountData, roomId: RoomId): AccountData {
  const ids = data.messages.filter((m) => m.roomId === roomId && !m.deleted).map((m) => m.id);
  return deleteMessages(data, ids);
}

/**
 * 대화방 지우기 (C-02). 방과 그 방 메시지를 함께 뺀다.
 * 페어마다 대화방은 하나 이상 남아야 해서, 마지막 방이면 그대로 돌려준다.
 */
export function removeRoom(data: AccountData, roomId: RoomId): AccountData {
  const room = data.rooms.find((r) => r.id === roomId);
  if (!room) return data;
  if (data.rooms.filter((r) => r.pairId === room.pairId).length <= 1) return data;
  return {
    ...data,
    rooms: data.rooms.filter((r) => r.id !== roomId),
    messages: data.messages.filter((m) => m.roomId !== roomId),
  };
}
