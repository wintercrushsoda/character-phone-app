import { actsOn } from "@core/acts";
import type { ChatPrompt, ChatTurn } from "@core/ai";
import { formatGap, type InitiativeCue } from "@core/initiative";
import { formatClock, formatLongDate, withAnd } from "@core/summary";
import type { AccountData, Message, PairId, RoomId, Timestamp } from "@core/types";
import { historyWindow, recapFor } from "./history";
import { findRepeatedPhrases } from "./repeats";
import { PROMPT_TEXT as T } from "./text";

const section = (title: string, body: string) => (body.trim() ? `${title}\n${body.trim()}` : "");

/**
 * 페어 설정(캐릭터·나·관계·기억)으로 지시문을 만든다. 같은 페어면 매번 같은 글이 된다.
 * recap: 지난 대화창 밖으로 나간 앞부분 요약 (창이 밀릴 때만 바뀐다)
 */
export function buildSystem(data: AccountData, pairId: PairId, recap = ""): string {
  const pair = data.pairs.find((p) => p.id === pairId);
  const character = data.characters.find((c) => c.id === pair?.characterId);
  const persona = data.personas.find((p) => p.id === pair?.personaId);
  const name = character?.name.trim() || "캐릭터";
  const me = persona?.name.trim() || "나";
  return [
    T.intro(name, withAnd(me)),
    section(T.character(name), character?.profile ?? ""),
    section(T.speech(name), character?.speechExamples ?? ""),
    section(T.persona(me), persona?.profile ?? ""),
    section(T.relationship, pair?.relationship ?? ""),
    section(T.memory, pair?.memory ?? ""),
    section(T.recap, recap),
    T.rules(actsOn(pair)),
  ]
    .filter(Boolean)
    .join("\n\n");
}

function textOf(m: Message): string {
  const parts = [m.photoIds.length > 0 ? T.photo : "", m.text.trim()].filter(Boolean);
  const text = parts.join(" ");
  return m.sender === "system" ? T.situation(text) : text;
}

/**
 * 대화방 메시지 → 주고받은 차례. 같은 쪽이 연달아 보낸 말풍선은 하나로 합친다
 * (캐릭터 말풍선은 원래 빈 줄로 나뉘어 온 것이라 빈 줄로 다시 잇는다).
 * 첫 차례와 마지막 차례가 항상 user가 되게 맞춘다.
 */
export function buildTurns(messages: readonly Message[]): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (const m of historyWindow(messages).kept) {
    const text = textOf(m);
    if (!text) continue;
    const role = m.sender === "character" ? "assistant" : "user";
    const prev = turns[turns.length - 1];
    const photos = role === "user" && m.photoIds.length ? m.photoIds : [];
    if (prev?.role === role) {
      prev.text += role === "assistant" ? `\n\n${text}` : `\n${text}`;
      if (photos.length) prev.photoIds = [...(prev.photoIds ?? []), ...photos];
    } else turns.push(photos.length ? { role, text, photoIds: [...photos] } : { role, text });
  }
  if (turns[0]?.role !== "user") turns.unshift({ role: "user", text: T.opened });
  if (turns[turns.length - 1]?.role !== "user") turns.push({ role: "user", text: T.goOn });
  return turns;
}

/** 답장을 받을 때 AI에 보내는 것 전부 */
export function buildPrompt(
  data: AccountData,
  pairId: PairId,
  roomId: RoomId,
  now: Timestamp,
): ChatPrompt {
  const messages = data.messages
    .filter((m) => m.roomId === roomId)
    .sort((a, b) => a.sentAt - b.sentAt);
  const room = data.rooms.find((r) => r.id === roomId);
  // 최근 답장에서 되풀이된 표현은 지시문(캐시되는 앞부분)이 아니라 맨 끝 안내에만 붙인다
  const repeated = findRepeatedPhrases(messages);
  const clock = T.now(`${formatLongDate(now)} ${formatClock(now)}`);
  return {
    system: buildSystem(data, pairId, recapFor(room, historyWindow(messages).cutoffAt)),
    turns: buildTurns(messages),
    context: repeated.length ? `${clock}\n${T.avoid(repeated)}` : clock,
  };
}

/**
 * 메모를 캐릭터에게 보여 주고 한마디 듣기 (X-03).
 * 지시문은 대화 답장과 같고, 지난 대화 없이 메모 한 장만 보낸다.
 */
export function buildMemoPrompt(
  data: AccountData,
  pairId: PairId,
  memo: { title: string; body: string },
  now: Timestamp,
): ChatPrompt {
  return {
    system: buildSystem(data, pairId),
    turns: [{ role: "user", text: T.memo(memo.title.trim(), memo.body) }],
    context: T.now(`${formatLongDate(now)} ${formatClock(now)}`),
  };
}

/**
 * 먼저 톡 (I-03·I-04). 대화방 지난 대화는 그대로 보내고, 마지막에 "당신이 먼저 말 걸 차례"라는 상황을 붙인다.
 */
export function buildInitiativePrompt(
  data: AccountData,
  pairId: PairId,
  roomId: RoomId,
  now: Timestamp,
  cue: InitiativeCue,
): ChatPrompt {
  const base = buildPrompt(data, pairId, roomId, now);
  const nudge = T.firstTalk[cue.kind](formatGap(cue.quietFor));
  const turns = [...base.turns];
  const last = turns[turns.length - 1];
  // 캐릭터 말 뒤에 붙던 "(이어서 보내 주세요)"는 상황 안내로 바꾼다
  if (last?.role === "user" && last.text === T.goOn)
    turns[turns.length - 1] = { role: "user", text: nudge };
  else if (last?.role === "user")
    turns[turns.length - 1] = { ...last, text: `${last.text}\n${nudge}` };
  else turns.push({ role: "user", text: nudge });
  return { ...base, turns };
}
