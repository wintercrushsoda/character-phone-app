import { daysTogether } from "@core/summary";
import type {
  AccountData,
  CharacterId,
  Pair,
  PairId,
  PersonaId,
  PhoneColors,
  Timestamp,
} from "@core/types";
import { pairsOfCharacter, pairsOfPersona, phoneOfPair } from "./ops";

/** 캐릭터·나 목록의 한 줄 */
export interface PeopleRow {
  id: string;
  name: string;
  /** 설정 글의 첫 줄. 비어 있으면 "" */
  note: string;
  pairCount: number;
  /** 프로필 사진 번호. 없으면 null */
  photo: string | null;
  /** 사진 칸 색. 캐릭터는 담긴 폰의 색, 폰이 없거나 나(페르소나)면 null */
  colors: PhoneColors | null;
}

/** 페어로 가는 한 줄 */
export interface PairLink {
  pairId: PairId;
  /** "캐릭터 × 나" */
  title: string;
  characterName: string;
  personaName: string;
  /** 프로필 사진 번호 (시안 H4). 없으면 null */
  characterPhoto: string | null;
  personaPhoto: string | null;
  /** 담긴 폰 이름. 어느 폰에도 없으면 null */
  phoneName: string | null;
  days: number;
  colors: PhoneColors | null;
}

const firstLine = (text: string) => text.trim().split("\n")[0]?.trim() ?? "";

/** 캐릭터 사진 칸 색: 이 캐릭터가 있는 첫 페어가 담긴 폰의 색 */
export function colorsOfCharacter(data: AccountData, id: CharacterId): PhoneColors | null {
  for (const pair of pairsOfCharacter(data, id)) {
    const phone = phoneOfPair(data, pair.id);
    if (phone) return phone.colors;
  }
  return null;
}

export function listCharacters(data: AccountData): PeopleRow[] {
  return data.characters.map((c) => ({
    id: c.id,
    name: c.name,
    photo: c.photoId,
    note: firstLine(c.profile),
    pairCount: pairsOfCharacter(data, c.id).length,
    colors: colorsOfCharacter(data, c.id),
  }));
}

export function listPersonas(data: AccountData): PeopleRow[] {
  return data.personas.map((p) => ({
    id: p.id,
    name: p.name,
    photo: p.photoId,
    note: firstLine(p.profile),
    pairCount: pairsOfPersona(data, p.id).length,
    colors: null,
  }));
}

export function pairLink(data: AccountData, pair: Pair, now: Timestamp): PairLink {
  const character = data.characters.find((c) => c.id === pair.characterId);
  const persona = data.personas.find((p) => p.id === pair.personaId);
  const characterName = character?.name ?? "";
  const personaName = persona?.name ?? "";
  const phone = phoneOfPair(data, pair.id);
  return {
    pairId: pair.id,
    title: `${characterName} × ${personaName}`,
    characterName,
    personaName,
    characterPhoto: character?.photoId ?? null,
    personaPhoto: persona?.photoId ?? null,
    phoneName: phone?.name ?? null,
    days: daysTogether(pair.startedAt, now),
    colors: phone?.colors ?? null,
  };
}

export function pairLinksOfCharacter(data: AccountData, id: CharacterId, now: Timestamp) {
  return pairsOfCharacter(data, id).map((p) => pairLink(data, p, now));
}

export function pairLinksOfPersona(data: AccountData, id: PersonaId, now: Timestamp) {
  return pairsOfPersona(data, id).map((p) => pairLink(data, p, now));
}

/** 말투 예시를 말풍선으로: 빈 줄은 뺀다 */
export function speechLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

/** 방해 금지 시간 고르기에 쓰는 시각 이름. 0 → "밤 12시", 8 → "아침 8시" */
export function hourLabel(h: number): string {
  if (h === 0) return "밤 12시";
  if (h < 6) return `새벽 ${h}시`;
  if (h < 9) return `아침 ${h}시`;
  if (h < 12) return `오전 ${h}시`;
  if (h === 12) return "낮 12시";
  if (h < 18) return `오후 ${h - 12}시`;
  if (h < 21) return `저녁 ${h - 12}시`;
  return `밤 ${h - 12}시`;
}

/** 새로 켠 방해 금지 시간의 처음 값: 새벽 1시 ~ 아침 8시 */
export const DEFAULT_QUIET = { from: 1, to: 8 } as const;

/** 폰에 담긴 페어 한 줄 (시안 J1) */
export interface PhonePairRow extends PairLink {
  rooms: number;
  /** 이 폰 말고 이 페어가 담긴 폰 이름들 */
  otherPhones: string[];
}

function phonePairRow(
  data: AccountData,
  pair: Pair,
  phoneId: string,
  now: Timestamp,
): PhonePairRow {
  const link = pairLink(data, pair, now);
  const here = data.phones.find((p) => p.id === phoneId);
  return {
    ...link,
    colors: here?.pairIds.includes(pair.id) ? here.colors : link.colors,
    rooms: data.rooms.filter((r) => r.pairId === pair.id).length,
    otherPhones: data.phones
      .filter((p) => p.id !== phoneId && p.pairIds.includes(pair.id))
      .map((p) => p.name),
  };
}

/** 이 폰에 담긴 페어, 친구 목록 순서대로 */
export function pairsInPhone(data: AccountData, phoneId: string, now: Timestamp): PhonePairRow[] {
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return [];
  return phone.pairIds.flatMap((id) => {
    const pair = data.pairs.find((p) => p.id === id);
    return pair ? [phonePairRow(data, pair, phoneId, now)] : [];
  });
}

/** 이 폰에 아직 없는 페어 (페어 담기 서랍) */
export function pairsNotInPhone(
  data: AccountData,
  phoneId: string,
  now: Timestamp,
): PhonePairRow[] {
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return [];
  return data.pairs
    .filter((p) => !phone.pairIds.includes(p.id))
    .map((p) => phonePairRow(data, p, phoneId, now));
}
