import type {
  AccountData,
  Character,
  CharacterId,
  Pair,
  PairId,
  Persona,
  PersonaId,
  Phone,
} from "@core/types";

/**
 * 캐릭터·나·페어 만들기·고치기·지우기. 모두 원본을 고치지 않고 새 AccountData를 돌려준다.
 * 지울 수 없는 경우(페어가 쓰는 중)에는 받은 그대로 돌려준다.
 */

/** 이 캐릭터가 들어 있는 페어들 */
export function pairsOfCharacter(data: AccountData, id: CharacterId): Pair[] {
  return data.pairs.filter((p) => p.characterId === id);
}

/** 이 나로 대화하는 페어들 */
export function pairsOfPersona(data: AccountData, id: PersonaId): Pair[] {
  return data.pairs.filter((p) => p.personaId === id);
}

/** 이 페어가 담긴 첫 폰 */
export function phoneOfPair(data: AccountData, pairId: PairId): Phone | undefined {
  return data.phones.find((ph) => ph.pairIds.includes(pairId));
}

/** 같은 번호가 있으면 바꾸고, 없으면 맨 뒤에 넣는다 */
function put<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [...list, item];
}

export function saveCharacter(data: AccountData, character: Character): AccountData {
  return { ...data, characters: put(data.characters, character) };
}

export function savePersona(data: AccountData, persona: Persona): AccountData {
  return { ...data, personas: put(data.personas, persona) };
}

/** 페어는 고치기만 한다. 새 페어는 폰에 담을 때 만든다 (M-04) */
export function savePair(data: AccountData, pair: Pair): AccountData {
  if (!data.pairs.some((p) => p.id === pair.id)) return data;
  return { ...data, pairs: put(data.pairs, pair) };
}

/** 페어가 쓰는 캐릭터는 지우지 않는다 (페어와 대화가 같이 사라지는 사고를 막는다) */
export function removeCharacter(data: AccountData, id: CharacterId): AccountData {
  if (pairsOfCharacter(data, id).length) return data;
  if (!data.characters.some((c) => c.id === id)) return data;
  return { ...data, characters: data.characters.filter((c) => c.id !== id) };
}

export function removePersona(data: AccountData, id: PersonaId): AccountData {
  if (pairsOfPersona(data, id).length) return data;
  if (!data.personas.some((p) => p.id === id)) return data;
  return { ...data, personas: data.personas.filter((p) => p.id !== id) };
}

/** 페어를 지우면 그 대화방·메시지도 지우고, 폰에서도 뺀다. 캐릭터와 나는 남는다 */
export function removePair(data: AccountData, pairId: PairId): AccountData {
  if (!data.pairs.some((p) => p.id === pairId)) return data;
  const roomIds = new Set(data.rooms.filter((r) => r.pairId === pairId).map((r) => r.id));
  return {
    ...data,
    pairs: data.pairs.filter((p) => p.id !== pairId),
    rooms: data.rooms.filter((r) => r.pairId !== pairId),
    messages: data.messages.filter((m) => !roomIds.has(m.roomId)),
    phones: data.phones.map((ph) =>
      ph.pairIds.includes(pairId)
        ? { ...ph, pairIds: ph.pairIds.filter((id) => id !== pairId) }
        : ph,
    ),
  };
}
