import type {
  AccountData,
  Character,
  Memo,
  Message,
  Pair,
  Persona,
  Phone,
  Room,
  SpendLimit,
  UsageDay,
} from "@core/types";

/**
 * 여러 기기 동기화의 단위는 "기록(record)" 하나. 캐릭터 한 명, 메시지 하나가 기록 하나다.
 * 이름(key)에 주인을 붙여서, 페어 하나·폰 하나 칸만 골라 비교할 수 있게 한다.
 *
 * - character:<id> · persona:<id> · pair:<id> · phone:<id>
 * - order:<characters|personas|pairs|phones>  (목록 순서. 폰 관리 화면 넘기는 순서 등)
 * - room:<페어ID>:<id> · message:<페어ID>:<id>
 * - memo:<폰ID>:<id>
 * - usage:<날짜 20261214>:<페어ID 또는 none>  (AI 사용량 하루 묶음)
 * - spend:limit  (비용 한도)
 *
 * 값이 null이면 지운 기록이다 (다른 기기에 지운 사실을 알리려고 남긴다).
 */
export type RecordKey = string;
export type RecordMap = Map<RecordKey, unknown>;

export interface RecordChange {
  key: RecordKey;
  /** null = 지움 */
  value: unknown;
}

export const COMMON_LISTS = ["characters", "personas", "pairs", "phones"] as const;
export type CommonList = (typeof COMMON_LISTS)[number];

const ONE: Record<CommonList, string> = {
  characters: "character",
  personas: "persona",
  pairs: "pair",
  phones: "phone",
};

/** 기록 이름 모양 (서버가 받을 때도 이것으로 확인한다) */
export const RECORD_KEY = /^[a-z]+(?::[A-Za-z0-9_-]{1,64}){1,2}$/;

export const keyOf = {
  item: (list: CommonList, id: string) => `${ONE[list]}:${id}`,
  order: (list: CommonList) => `order:${list}`,
  room: (pairId: string, id: string) => `room:${pairId}:${id}`,
  message: (pairId: string, id: string) => `message:${pairId}:${id}`,
  memo: (phoneId: string, id: string) => `memo:${phoneId}:${id}`,
  usage: (d: UsageDay) => `usage:${d.day.replaceAll("-", "")}:${d.pairId ?? "none"}`,
  spendLimit: () => "spend:limit",
};

/** 한 번에 비교할 칸. 이 이름으로 시작하는 기록만 본다 */
export const scopeOf = {
  list: (list: CommonList) => [`${ONE[list]}:`, keyOf.order(list)],
  phone: (phoneId: string) => [keyOf.item("phones", phoneId)],
  pairChat: (pairId: string) => [`room:${pairId}:`, `message:${pairId}:`],
  memos: (phoneId: string) => [`memo:${phoneId}:`],
  usage: () => ["usage:", keyOf.spendLimit()],
};

const inScope = (key: string, scope: readonly string[]) =>
  scope.some((s) => (s.endsWith(":") ? key.startsWith(s) : key === s));

/** 계정 데이터 전부 → 기록들 */
export function toRecords(data: AccountData): RecordMap {
  const out: RecordMap = new Map();
  for (const list of COMMON_LISTS) addList(out, list, data[list]);
  for (const pair of data.pairs) addPairChat(out, pair.id, data.rooms, data.messages);
  for (const memo of data.memos) out.set(keyOf.memo(memo.phoneId, memo.id), memo);
  addUsage(out, data.usage ?? [], data.spendLimit ?? null);
  return out;
}

function addUsage(out: RecordMap, days: readonly UsageDay[], limit: SpendLimit | null) {
  for (const d of days) out.set(keyOf.usage(d), d);
  if (limit) out.set(keyOf.spendLimit(), limit);
}

function addList(out: RecordMap, list: CommonList, items: readonly { id: string }[]) {
  for (const item of items) out.set(keyOf.item(list, item.id), item);
  out.set(
    keyOf.order(list),
    items.map((i) => i.id),
  );
}

function addPairChat(
  out: RecordMap,
  pairId: string,
  rooms: readonly Room[],
  messages: readonly Message[],
) {
  const mine = rooms.filter((r) => r.pairId === pairId);
  const ids = new Set(mine.map((r) => r.id));
  for (const r of mine) out.set(keyOf.room(pairId, r.id), r);
  for (const m of messages) if (ids.has(m.roomId)) out.set(keyOf.message(pairId, m.id), m);
}

/** 칸 하나의 새 기록들 (store가 저장할 때 넘기는 모양 그대로 받는다) */
export const recordsFor = {
  list(list: CommonList, items: readonly { id: string }[]): RecordMap {
    const out: RecordMap = new Map();
    addList(out, list, items);
    return out;
  },
  phone(phone: Phone): RecordMap {
    return new Map([[keyOf.item("phones", phone.id), phone]]);
  },
  pairChat(pairId: string, rooms: readonly Room[], messages: readonly Message[]): RecordMap {
    const out: RecordMap = new Map();
    addPairChat(out, pairId, rooms, messages);
    return out;
  },
  memos(phoneId: string, memos: readonly Memo[]): RecordMap {
    return new Map(memos.map((m) => [keyOf.memo(phoneId, m.id), m]));
  },
  usage(days: readonly UsageDay[], limit: SpendLimit | null): RecordMap {
    const out: RecordMap = new Map();
    addUsage(out, days, limit);
    return out;
  },
};

/**
 * 칸 하나를 새 기록들로 바꿀 때 무엇이 달라졌는지. 없어진 기록은 null(지움)로 낸다.
 * `current`는 그대로 두고 바뀐 것만 돌려준다.
 */
export function diffScope(
  current: RecordMap,
  scope: readonly string[],
  next: RecordMap,
): RecordChange[] {
  const changes: RecordChange[] = [];
  for (const [key, value] of next) {
    const before = current.get(key);
    if (before === undefined || before === null || !same(before, value))
      changes.push({ key, value });
  }
  for (const [key, value] of current) {
    if (value !== null && inScope(key, scope) && !next.has(key)) changes.push({ key, value: null });
  }
  return changes;
}

/** 기록들 → 계정 데이터. 순서 기록이 있으면 그 순서로, 없는 것은 뒤에 붙인다 */
export function fromRecords(map: RecordMap): AccountData {
  const lists = {
    characters: [] as Character[],
    personas: [] as Persona[],
    pairs: [] as Pair[],
    phones: [] as Phone[],
  };
  const rooms: Room[] = [];
  const messages: Message[] = [];
  const memos: Memo[] = [];
  const usage: UsageDay[] = [];
  let spendLimit: SpendLimit | null = null;
  const kindOf = new Map<string, CommonList>(COMMON_LISTS.map((l) => [ONE[l], l] as const));
  for (const [key, value] of map) {
    if (value === null || value === undefined) continue;
    const kind = key.slice(0, key.indexOf(":"));
    const list = kindOf.get(kind);
    if (list) (lists[list] as unknown[]).push(value);
    else if (kind === "room") rooms.push(value as Room);
    else if (kind === "message") messages.push(value as Message);
    else if (kind === "memo") memos.push(value as Memo);
    else if (kind === "usage") usage.push(value as UsageDay);
    else if (key === keyOf.spendLimit()) spendLimit = value as SpendLimit;
  }
  for (const list of COMMON_LISTS) {
    const order = map.get(keyOf.order(list));
    if (Array.isArray(order))
      lists[list] = sortBy(lists[list] as { id: string }[], order as string[]) as never;
  }
  // 대화방·메시지·메모는 화면이 시각으로 정렬한다. 여기서는 보기 좋게 시간 순으로만 둔다
  messages.sort((a, b) => a.sentAt - b.sentAt || (a.id < b.id ? -1 : 1));
  // 지운 페어의 대화가 남아 있으면 버린다
  const pairIds = new Set(lists.pairs.map((p) => p.id));
  const liveRooms = rooms.filter((r) => pairIds.has(r.pairId));
  const roomIds = new Set(liveRooms.map((r) => r.id));
  return {
    ...lists,
    rooms: liveRooms,
    messages: messages.filter((m) => roomIds.has(m.roomId)),
    memos,
    usage,
    spendLimit,
  };
}

function sortBy<T extends { id: string }>(items: T[], order: readonly string[]): T[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return [...items].sort(
    (a, b) => (at.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (at.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  );
}

/** 받은 기록들을 넣는다. `keep`에 있는 이름(아직 서버에 못 보낸 내 변경)은 건드리지 않는다 */
export function applyRecords(
  map: RecordMap,
  incoming: readonly RecordChange[],
  keep: ReadonlySet<string> = new Set(),
): RecordMap {
  const next = new Map(map);
  for (const { key, value } of incoming) {
    if (keep.has(key)) continue;
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  return next;
}

/** 같은 값인지 (JSON으로 비교. 기록은 JSON으로 주고받는다) */
export function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
