import type { Message, Room, Timestamp } from "@core/types";

/**
 * AI에 보내는 지난 대화 창 (요금 줄이기).
 *
 * 예전에는 "최근 80개"를 매번 한 칸씩 밀어서 보냈다. 그러면 대화가 80개를 넘은 뒤로는
 * 맨 앞 메시지가 매번 바뀌어, 지난 대화를 싸게 다시 읽는 캐시가 매 턴 깨졌다.
 * 이제는 40개씩 한 번에 민다. 창은 40~79개 사이에서 움직이고, 맨 앞은 40개마다 한 번만 바뀐다.
 * 창 밖으로 나간 앞부분은 대화방 요약(Room.recap)으로 대신 알려 준다.
 */
export const HISTORY_KEEP = 40;
export const HISTORY_STEP = 40;
/** 한 번에 보내는 지난 대화 최대 개수 */
export const HISTORY_LIMIT = HISTORY_KEEP + HISTORY_STEP;

/** 지운 것을 뺀 메시지 수 → 창이 시작하는 자리 */
export function historyStart(count: number): number {
  if (count <= HISTORY_LIMIT) return 0;
  return Math.floor((count - HISTORY_KEEP) / HISTORY_STEP) * HISTORY_STEP;
}

/** 지운 것을 빼고 시간 순으로 */
const alive = (messages: readonly Message[]) => messages.filter((m) => !m.deleted);

/** AI에 보낼 지난 대화(창 안)와, 창 밖으로 나간 마지막 메시지의 시각(없으면 null) */
export function historyWindow(messages: readonly Message[]): {
  kept: Message[];
  cutoffAt: Timestamp | null;
} {
  const list = alive(messages);
  const start = historyStart(list.length);
  return {
    kept: list.slice(start),
    cutoffAt: start > 0 ? (list[start - 1]?.sentAt ?? null) : null,
  };
}

/**
 * 지금 지시문에 넣을 요약. 창 안 메시지까지 담은 요약은 쓰지 않는다
 * (같은 이야기를 두 번 보내지 않고, 창이 밀릴 때만 지시문이 바뀌게).
 */
export function recapFor(room: Room | undefined, cutoffAt: Timestamp | null): string {
  if (!room?.recap || cutoffAt === null) return "";
  if (room.recap.upToAt <= cutoffAt) return room.recap.text;
  const prev = room.recap.prev;
  return prev && prev.upToAt <= cutoffAt ? prev.text : "";
}

/** 창이 다음에 밀리기 이만큼 전부터 미리 요약해 둔다 */
const PREPARE_BEFORE = 10;

/**
 * 미리 만들어 둘 요약. 다음에 창이 밀리면 빠질 메시지들을 지금 요약해 두면,
 * 밀리는 순간 바로 쓸 수 있고 답장이 늦어지지 않는다.
 * 할 일이 없으면 null. before: 지금 요약(이어 쓸 바탕), add: 새로 요약에 넣을 메시지
 */
export function recapPlan(
  messages: readonly Message[],
  room: Room | undefined,
): { before: string; add: Message[]; upToAt: Timestamp } | null {
  const list = alive(messages);
  const nextStart = historyStart(list.length) + HISTORY_STEP;
  // 다음 밀림: 지운 것 뺀 수가 nextStart + HISTORY_KEEP 를 넘을 때
  if (list.length < nextStart + HISTORY_KEEP - PREPARE_BEFORE) return null;
  const last = list[nextStart - 1];
  if (!last) return null;
  const done = room?.recap;
  if (done && done.upToAt >= last.sentAt) return null;
  const from = done?.upToAt ?? Number.NEGATIVE_INFINITY;
  const add = list.slice(0, nextStart).filter((m) => m.sentAt > from);
  if (add.length === 0) return null;
  return { before: done?.text ?? "", add, upToAt: last.sentAt };
}

/** 새 요약을 대화방에 붙인다. 지금 요약은 prev로 남긴다 */
export function withRecap(room: Room, text: string, upToAt: Timestamp): Room {
  const prev = room.recap ? { text: room.recap.text, upToAt: room.recap.upToAt } : undefined;
  return { ...room, recap: prev ? { text, upToAt, prev } : { text, upToAt } };
}
