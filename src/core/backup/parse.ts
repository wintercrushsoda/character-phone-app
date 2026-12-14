import type {
  AccountData,
  Character,
  Memo,
  Message,
  Pair,
  Persona,
  Phone,
  Room,
} from "@core/types";
import { BACKUP_APP, BACKUP_VERSION, type BackupFile, type BackupPhoto } from "./format";
import { COMMON_OWNER } from "./make";

/**
 * 백업 파일 읽기. 파일은 밖에서 온 것이라 믿지 않는다:
 * 모양이 맞는 줄만 남기고, 없는 주인을 가리키는 줄(주인 없는 대화방·메모)은 뺀다.
 * ID는 동기화 기록 이름 규칙(영문·숫자·_-, 64자까지)에 맞아야 한다.
 */

export type ParseFail =
  /** 글자 파일이 아니거나 JSON이 아님 */
  | "not-json"
  /** 이 앱이 만든 백업이 아님 */
  | "not-backup"
  /** 더 새 버전 앱에서 만든 파일 */
  | "too-new"
  /** 앱 파일은 맞는데 안이 망가짐 */
  | "broken";

export type ParseResult = { ok: true; file: BackupFile } | { ok: false; reason: ParseFail };

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const IMAGE_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === "string" && ID.test(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isIdOrNull = (v: unknown) => v === null || isId(v);

/** 모양 검사를 통과한 줄만, ID가 겹치면 앞의 것만 */
function keep<T extends { id: string }>(list: unknown, ok: (v: Obj) => boolean): T[] {
  if (!Array.isArray(list)) throw new Error("not a list");
  const seen = new Set<string>();
  const out: T[] = [];
  for (const v of list) {
    if (!isObj(v) || !isId(v.id) || seen.has(v.id) || !ok(v)) continue;
    seen.add(v.id);
    out.push(v as unknown as T);
  }
  return out;
}

const okCharacter = (v: Obj) =>
  isStr(v.name) &&
  isIdOrNull(v.photoId) &&
  isStr(v.profile) &&
  isStr(v.speechExamples) &&
  isNum(v.updatedAt);
const okPersona = (v: Obj) =>
  isStr(v.name) && isIdOrNull(v.photoId) && isStr(v.profile) && isNum(v.updatedAt);
const okPair = (v: Obj) =>
  isId(v.characterId) &&
  isId(v.personaId) &&
  isStr(v.relationship) &&
  isStr(v.memory) &&
  isStr(v.greeting) &&
  isStr(v.initiative) &&
  isNum(v.startedAt) &&
  isNum(v.updatedAt);
const okPhone = (v: Obj) =>
  isStr(v.name) &&
  isStr(v.carrier) &&
  isObj(v.colors) &&
  Array.isArray(v.pairIds) &&
  isStr(v.passcode) &&
  isNum(v.updatedAt);
const okRoom = (v: Obj) => isId(v.pairId) && isStr(v.title) && isNum(v.updatedAt);
const okMessage = (v: Obj) =>
  isId(v.roomId) &&
  (v.sender === "me" || v.sender === "character" || v.sender === "system") &&
  isStr(v.text) &&
  Array.isArray(v.photoIds) &&
  v.photoIds.every(isStr) &&
  isNum(v.sentAt) &&
  typeof v.unread === "boolean" &&
  typeof v.deleted === "boolean";
const okMemo = (v: Obj) => isId(v.phoneId) && isStr(v.title) && isStr(v.body) && isNum(v.updatedAt);

function readData(raw: unknown): AccountData {
  if (!isObj(raw)) throw new Error("no data");
  const characters = keep<Character>(raw.characters, okCharacter);
  const personas = keep<Persona>(raw.personas, okPersona);
  const charIds = new Set(characters.map((c) => c.id));
  const personaIds = new Set(personas.map((p) => p.id));
  const pairs = keep<Pair>(raw.pairs, okPair).filter(
    (p) => charIds.has(p.characterId) && personaIds.has(p.personaId),
  );
  const pairIds = new Set<string>(pairs.map((p) => p.id));
  const phones = keep<Phone>(raw.phones, okPhone).map((p) => ({
    ...p,
    pairIds: p.pairIds.filter((id) => pairIds.has(id)),
  }));
  const phoneIds = new Set<string>(phones.map((p) => p.id));
  const rooms = keep<Room>(raw.rooms, okRoom).filter((r) => pairIds.has(r.pairId));
  const roomIds = new Set<string>(rooms.map((r) => r.id));
  const messages = keep<Message>(raw.messages, okMessage).filter((m) => roomIds.has(m.roomId));
  const memos = keep<Memo>(raw.memos, okMemo).filter((m) => phoneIds.has(m.phoneId));
  return { characters, personas, pairs, phones, rooms, messages, memos };
}

function readPhotos(raw: unknown, phoneIds: Set<string>): BackupPhoto[] {
  if (!Array.isArray(raw)) throw new Error("no photos");
  const seen = new Set<string>();
  const out: BackupPhoto[] = [];
  for (const v of raw) {
    if (!isObj(v) || !isId(v.id) || !isStr(v.owner)) continue;
    if (v.owner !== COMMON_OWNER && !phoneIds.has(v.owner)) continue;
    const key = `${v.owner}/${v.id}`;
    if (seen.has(key)) continue;
    if (!isNum(v.addedAt) || !isNum(v.width) || !isNum(v.height)) continue;
    const full = v.full === "" || (isStr(v.full) && IMAGE_URL.test(v.full)) ? v.full : null;
    const thumb = isStr(v.thumb) && IMAGE_URL.test(v.thumb) ? v.thumb : null;
    if (full === null || thumb === null) continue;
    const c = v.crop;
    const crop =
      isObj(c) && isNum(c.x) && isNum(c.y) && isNum(c.zoom)
        ? { x: c.x, y: c.y, zoom: c.zoom }
        : undefined;
    seen.add(key);
    out.push({
      owner: v.owner,
      id: v.id,
      addedAt: v.addedAt,
      width: v.width,
      height: v.height,
      ...(crop ? { crop } : {}),
      full: full as string,
      thumb,
    });
  }
  return out;
}

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not-json" };
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP) return { ok: false, reason: "not-backup" };
  if (!isNum(raw.version) || raw.version < 1) return { ok: false, reason: "broken" };
  if (raw.version > BACKUP_VERSION) return { ok: false, reason: "too-new" };
  try {
    const data = readData(raw.data);
    const photos = readPhotos(raw.photos, new Set(data.phones.map((p) => p.id)));
    return {
      ok: true,
      file: {
        app: BACKUP_APP,
        version: raw.version,
        createdAt: isNum(raw.createdAt) ? raw.createdAt : 0,
        from: raw.from === "local" ? "local" : "remote",
        data,
        photos,
      },
    };
  } catch {
    return { ok: false, reason: "broken" };
  }
}
