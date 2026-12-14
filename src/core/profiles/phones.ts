import type { AccountData, Pair, PairId, Phone, PhoneColors, PhoneId } from "@core/types";

/**
 * 폰 만들기·지우기, 폰에 페어 담기·빼기·순서 바꾸기 (M-04).
 * 모두 원본을 고치지 않고 새 AccountData를 돌려준다. 할 일이 없으면 받은 그대로 돌려준다.
 */

/** 새 폰에서 고르는 색 묶음 (시안 J3). 앞의 셋은 예시 폰과 같은 색 */
export const PHONE_PALETTES: readonly { id: string; label: string; colors: PhoneColors }[] = [
  {
    id: "rose",
    label: "장미",
    colors: { bg: "#5A2A3C", c1: "#A24C67", c2: "#2C141E", soft: "#F0CDD8" },
  },
  {
    id: "sea",
    label: "밤바다",
    colors: { bg: "#22355A", c1: "#3C62A0", c2: "#111B2F", soft: "#C9D6F0" },
  },
  {
    id: "forest",
    label: "숲",
    colors: { bg: "#1F3D2D", c1: "#3D7350", c2: "#0F2019", soft: "#C7E0CF" },
  },
  {
    id: "amber",
    label: "호박",
    colors: { bg: "#5A3A1E", c1: "#B07A3C", c2: "#2A1A0C", soft: "#F2D6B3" },
  },
  {
    id: "lilac",
    label: "라일락",
    colors: { bg: "#3E2F5A", c1: "#7D64A8", c2: "#1C1530", soft: "#DCCFF0" },
  },
  {
    id: "ink",
    label: "먹",
    colors: { bg: "#2A2A30", c1: "#5C5C66", c2: "#141418", soft: "#E4E2E8" },
  },
];

/** 색 4개가 모두 같은 묶음 */
export function paletteOf(colors: PhoneColors): string | null {
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return (
    PHONE_PALETTES.find(
      (p) =>
        same(p.colors.bg, colors.bg) &&
        same(p.colors.c1, colors.c1) &&
        same(p.colors.c2, colors.c2) &&
        same(p.colors.soft, colors.soft),
    )?.id ?? null
  );
}

/** 이 페어가 담긴 폰 전부 */
export function phonesOfPair(data: AccountData, pairId: PairId): Phone[] {
  return data.phones.filter((ph) => ph.pairIds.includes(pairId));
}

/** 같은 캐릭터 × 나로 이미 있는 페어 (먼저 만든 것부터) */
export function samePairs(data: AccountData, characterId: string, personaId: string): Pair[] {
  return data.pairs.filter((p) => p.characterId === characterId && p.personaId === personaId);
}

const changePhone = (data: AccountData, phoneId: PhoneId, edit: (phone: Phone) => Phone | null) => {
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return data;
  const next = edit(phone);
  if (!next) return data;
  return { ...data, phones: data.phones.map((p) => (p.id === phoneId ? next : p)) };
};

/** 폰 친구 목록 맨 아래에 담는다. 이미 있으면 그대로 */
export function addPairToPhone(data: AccountData, phoneId: PhoneId, pairId: PairId): AccountData {
  if (!data.pairs.some((p) => p.id === pairId)) return data;
  return changePhone(data, phoneId, (ph) =>
    ph.pairIds.includes(pairId) ? null : { ...ph, pairIds: [...ph.pairIds, pairId] },
  );
}

/** 폰에서 뺀다. 페어와 대화는 남는다 */
export function removePairFromPhone(
  data: AccountData,
  phoneId: PhoneId,
  pairId: PairId,
): AccountData {
  return changePhone(data, phoneId, (ph) =>
    ph.pairIds.includes(pairId)
      ? { ...ph, pairIds: ph.pairIds.filter((id) => id !== pairId) }
      : null,
  );
}

/** 순서를 한 칸 옮긴다 (by = -1 위로, 1 아래로). 맨 위 페어의 D+가 잠금화면에 보인다 */
export function movePairInPhone(
  data: AccountData,
  phoneId: PhoneId,
  pairId: PairId,
  by: -1 | 1,
): AccountData {
  return changePhone(data, phoneId, (ph) => {
    const i = ph.pairIds.indexOf(pairId);
    const j = i + by;
    if (i < 0 || j < 0 || j >= ph.pairIds.length) return null;
    const pairIds = [...ph.pairIds];
    [pairIds[i], pairIds[j]] = [pairIds[j] as PairId, pairIds[i] as PairId];
    return { ...ph, pairIds };
  });
}

/** 새 페어를 만들어 폰에 담는다. 어느 폰에도 없는 새 페어가 생기지 않게 둘을 한 번에 한다 (결정 0011) */
export function createPairInPhone(data: AccountData, phoneId: PhoneId, pair: Pair): AccountData {
  if (data.pairs.some((p) => p.id === pair.id)) return data;
  if (!data.phones.some((p) => p.id === phoneId)) return data;
  return addPairToPhone({ ...data, pairs: [...data.pairs, pair] }, phoneId, pair.id);
}

/** 새 폰을 맨 뒤에 넣는다. 첫 페어가 없으면 만들지 않는다 (빈 폰이 생기지 않게) */
export function addPhone(data: AccountData, phone: Phone, newPair?: Pair): AccountData {
  if (data.phones.some((p) => p.id === phone.id)) return data;
  const pairs =
    newPair && !data.pairs.some((p) => p.id === newPair.id) ? [...data.pairs, newPair] : data.pairs;
  const known = new Set(pairs.map((p) => p.id));
  const pairIds = phone.pairIds.filter((id) => known.has(id));
  if (pairIds.length === 0) return data;
  return { ...data, pairs, phones: [...data.phones, { ...phone, pairIds }] };
}

/** 폰을 지운다. 담긴 페어와 대화는 남는다 */
export function removePhone(data: AccountData, phoneId: PhoneId): AccountData {
  if (!data.phones.some((p) => p.id === phoneId)) return data;
  return {
    ...data,
    phones: data.phones.filter((p) => p.id !== phoneId),
    memos: data.memos.filter((m) => m.phoneId !== phoneId),
  };
}

/** 이 폰에만 담긴 페어 (다른 폰에도 담겼으면 빠진다). 폰 지우기 "페어까지"가 지우는 것 (X1·X2) */
export function pairsOnlyIn(data: AccountData, phoneId: PhoneId): PairId[] {
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return [];
  const elsewhere = new Set(data.phones.filter((p) => p.id !== phoneId).flatMap((p) => p.pairIds));
  return phone.pairIds.filter((id) => !elsewhere.has(id));
}

/** 폰 지우기 창에 보여 줄 개수 (X1·X2). 사진 수는 사진 저장소가 따로 센다 */
export interface PhoneDeletePlan {
  /** 이 폰에 담긴 페어 수 */
  pairs: number;
  memos: number;
  /** 이 폰에만 있는 페어 ("페어까지"로 지워지는 것) */
  onlyPairs: PairId[];
  /** 이 폰에만 있는 페어의 대화(지우지 않은 메시지) 수 */
  onlyMessages: number;
  /** 다른 폰에도 담겨 남는 페어 */
  sharedPairs: PairId[];
}

export function phoneDeletePlan(data: AccountData, phoneId: PhoneId): PhoneDeletePlan {
  const phone = data.phones.find((p) => p.id === phoneId);
  const onlyPairs = pairsOnlyIn(data, phoneId);
  const only = new Set(onlyPairs);
  const rooms = new Set(data.rooms.filter((r) => only.has(r.pairId)).map((r) => r.id));
  return {
    pairs: phone?.pairIds.length ?? 0,
    memos: data.memos.filter((m) => m.phoneId === phoneId).length,
    onlyPairs,
    onlyMessages: data.messages.filter((m) => rooms.has(m.roomId) && !m.deleted).length,
    sharedPairs: (phone?.pairIds ?? []).filter((id) => !only.has(id)),
  };
}

/**
 * 폰과 이 폰에만 있는 페어(대화방·메시지 포함)를 지운다 (X1·X2 "페어까지").
 * 다른 폰에도 담긴 페어, 캐릭터와 나는 남는다.
 */
export function removePhoneAndPairs(data: AccountData, phoneId: PhoneId): AccountData {
  const only = new Set(pairsOnlyIn(data, phoneId));
  const next = removePhone(data, phoneId);
  if (next === data || only.size === 0) return next;
  const rooms = new Set(next.rooms.filter((r) => only.has(r.pairId)).map((r) => r.id));
  return {
    ...next,
    pairs: next.pairs.filter((p) => !only.has(p.id)),
    rooms: next.rooms.filter((r) => !only.has(r.pairId)),
    messages: next.messages.filter((m) => !rooms.has(m.roomId)),
  };
}
