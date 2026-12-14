import { createSampleData } from "@core/sample";
import type {
  AccountData,
  Memo,
  Message,
  PairId,
  Phone,
  PhoneId,
  Room,
  SpendLimit,
  UsageDay,
} from "@core/types";
import type { CommonPart } from "../types";

/**
 * 브라우저 저장 공간(localStorage) 칸 이름. 결정 0006대로 칸을 직접 나눈다.
 * - cp:common:<이름>      모든 폰이 같이 쓰는 것 (캐릭터·나·페어·폰 목록)
 * - cp:pair:<페어ID>:<이름> 페어마다 따로 (대화방·메시지)
 * - cp:phone:<폰ID>:<이름> 폰마다 따로 (메모, 나중에: 사진첩)
 */
const VERSION = 1;
const key = {
  version: "cp:common:version",
  characters: "cp:common:characters",
  personas: "cp:common:personas",
  pairs: "cp:common:pairs",
  phones: "cp:common:phones",
  rooms: (pairId: string) => `cp:pair:${pairId}:rooms`,
  messages: (pairId: string) => `cp:pair:${pairId}:messages`,
  memos: (phoneId: string) => `cp:phone:${phoneId}:memos`,
  usage: "cp:common:usage",
  spendLimit: "cp:common:spendLimit",
};

function read<T>(name: string, fallback: T): T {
  const raw = localStorage.getItem(name);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(name: string, value: unknown) {
  localStorage.setItem(name, JSON.stringify(value));
}

export function saveAll(data: AccountData) {
  write(key.characters, data.characters);
  write(key.personas, data.personas);
  write(key.pairs, data.pairs);
  write(key.phones, data.phones);
  for (const pair of data.pairs) {
    const rooms = data.rooms.filter((r) => r.pairId === pair.id);
    const roomIds = new Set(rooms.map((r) => r.id));
    write(key.rooms(pair.id), rooms);
    write(
      key.messages(pair.id),
      data.messages.filter((m) => roomIds.has(m.roomId)),
    );
  }
  for (const phone of data.phones) {
    savePhoneMemos(
      phone.id,
      data.memos.filter((m) => m.phoneId === phone.id),
    );
  }
  saveUsage(data.usage ?? [], data.spendLimit ?? null);
  write(key.version, VERSION);
}

/** 계정 데이터 칸을 모두 지우고 새 데이터로 쓴다 (백업 불러오기) */
export function replaceAll(data: AccountData) {
  const old: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && (k.startsWith("cp:pair:") || k.startsWith("cp:phone:"))) old.push(k);
  }
  for (const k of old) localStorage.removeItem(k);
  saveAll(data);
}

export function loadAll(): AccountData {
  const saved = loadExisting();
  if (saved) return saved;
  const sample = createSampleData(Date.now(), () => crypto.randomUUID().slice(0, 8));
  saveAll(sample);
  return sample;
}

/** 이 브라우저에 저장해 둔 데이터. 한 번도 저장한 적 없으면 null (예시 폰을 넣지 않는다) */
export function loadExisting(): AccountData | null {
  if (read<number | null>(key.version, null) === null) return null;
  const pairs = read<AccountData["pairs"]>(key.pairs, []);
  const phones = read<Phone[]>(key.phones, []);
  return {
    characters: read(key.characters, []),
    personas: read(key.personas, []),
    pairs,
    phones,
    rooms: pairs.flatMap((p) => read<Room[]>(key.rooms(p.id), [])),
    messages: pairs.flatMap((p) => read<Message[]>(key.messages(p.id), [])),
    memos: phones.flatMap((p) => read<Memo[]>(key.memos(p.id), [])),
    usage: read<UsageDay[]>(key.usage, []),
    spendLimit: read<SpendLimit | null>(key.spendLimit, null),
  };
}

export function savePhone(phone: Phone) {
  const phones = read<Phone[]>(key.phones, []);
  write(
    key.phones,
    phones.map((p) => (p.id === phone.id ? phone : p)),
  );
}

export function savePairChat(pairId: PairId, rooms: Room[], messages: Message[]) {
  write(key.rooms(pairId), rooms);
  write(key.messages(pairId), messages);
}

export function saveCommon<K extends CommonPart>(part: K, list: AccountData[K]) {
  write(key[part], list);
}

export function removePairChat(pairId: PairId) {
  localStorage.removeItem(key.rooms(pairId));
  localStorage.removeItem(key.messages(pairId));
}

export function savePhoneMemos(phoneId: PhoneId, memos: Memo[]) {
  if (memos.length === 0) localStorage.removeItem(key.memos(phoneId));
  else write(key.memos(phoneId), memos);
}

export function saveUsage(days: UsageDay[], limit: SpendLimit | null) {
  write(key.usage, days);
  if (limit) write(key.spendLimit, limit);
  else localStorage.removeItem(key.spendLimit);
}
