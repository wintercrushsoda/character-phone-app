import { removePhonePhotos } from "@app/photos";
import {
  addMessage,
  addRoom,
  clearRoom,
  deleteMessages,
  markRoomRead,
  pairIdOfRoom,
  removeRoom,
  renameRoom,
} from "@core/chat";
import { removeMemo, saveMemo } from "@core/memos";
import {
  addPairToPhone,
  addPhone,
  createPairInPhone,
  DEFAULT_QUIET,
  movePairInPhone,
  pairsOnlyIn,
  removeCharacter,
  removePair,
  removePairFromPhone,
  removePersona,
  removePhone,
  removePhoneAndPairs,
  saveCharacter,
  savePair,
  savePersona,
} from "@core/profiles";
import type {
  AccountData,
  Character,
  CharacterId,
  Memo,
  MemoId,
  Message,
  MessageId,
  Pair,
  PairId,
  Persona,
  PersonaId,
  Phone,
  PhoneColors,
  PhoneId,
  Room,
  RoomId,
  Sender,
} from "@core/types";
import type { AccountStore } from "./store";
import { createUsageActions } from "./usageActions";

const newId = () => crypto.randomUUID().slice(0, 12);

/** 새 페어를 만들 때 정하는 것. 나머지(기억·먼저 톡·기념일)는 기본값으로 시작해 페어 편집에서 고친다 */
export interface NewPairFields {
  characterId: CharacterId;
  personaId: PersonaId;
  relationship?: string;
  greeting?: string;
  /** 지금까지의 이야기 (대화 파일로 시작할 때 채워 온다) */
  memory?: string;
}

const freshPair = (f: NewPairFields, now: number): Pair => ({
  id: newId() as PairId,
  characterId: f.characterId,
  personaId: f.personaId,
  relationship: f.relationship?.trim() ?? "",
  memory: f.memory?.trim() ?? "",
  greeting: f.greeting?.trim() ?? "",
  initiative: "normal",
  quietHours: { ...DEFAULT_QUIET },
  startedAt: now,
  updatedAt: now,
});

/**
 * 데이터를 바꾸는 동작 전부. 새 기능이 데이터를 바꿔야 하면 여기에 이름 붙은 동작을 하나 더한다.
 * 계산은 core(순수 함수)가 하고, 여기서는 그 결과를 저장통에 넣고 어느 칸을 저장할지만 정한다.
 */
export function createActions(store: AccountStore) {
  const pairOf = (roomId: RoomId) => {
    const d = store.getSnapshot();
    return d ? pairIdOfRoom(d, roomId) : undefined;
  };
  const inPair = (roomId: RoomId, update: (d: AccountData) => AccountData) => {
    const pair = pairOf(roomId);
    if (pair) store.change(update, { pair });
  };
  const message = (roomId: RoomId, sender: Sender, text: string): Message => ({
    id: newId() as MessageId,
    roomId,
    sender,
    text,
    photoIds: [],
    sentAt: Date.now(),
    unread: false,
    deleted: false,
  });

  /** 새 대화방. 페어에 첫 인사가 있으면 캐릭터가 먼저 말한다 */
  const createRoom = (pairId: PairId, title: string): RoomId => {
    const now = Date.now();
    const room: Room = { id: newId() as RoomId, pairId, title, updatedAt: now };
    const greeting = store
      .getSnapshot()
      ?.pairs.find((p) => p.id === pairId)
      ?.greeting.trim();
    store.change(
      (d) => addRoom(d, room, greeting ? message(room.id, "character", greeting) : undefined),
      { pair: pairId },
    );
    return room.id;
  };

  return {
    ...createUsageActions(store),
    /** 폰 하나를 고친다 (암호, 이름, 색 …) */
    savePhone(phone: Phone) {
      const next = { ...phone, updatedAt: Date.now() };
      store.change((d) => ({ ...d, phones: d.phones.map((p) => (p.id === next.id ? next : p)) }), {
        phone: next.id,
      });
    },

    /** 내가 보낸 메시지 */
    sendMessage(roomId: RoomId, text: string, photoIds: readonly string[] = []): Message {
      const m = { ...message(roomId, "me", text), photoIds: [...photoIds] };
      inPair(roomId, (d) => addMessage(d, m));
      return m;
    },

    /**
     * 캐릭터 답장 말풍선 하나. 대화방을 보고 있지 않으면 unread로 (배지·새 메시지 배너).
     * initiative: 캐릭터가 먼저 보낸 톡의 첫 말풍선 (I-04)
     */
    addReply(roomId: RoomId, text: string, unread = false, initiative = false): Message {
      const m: Message = { ...message(roomId, "character", text), unread };
      if (initiative) m.initiative = true;
      inPair(roomId, (d) => addMessage(d, m));
      return m;
    },

    /** 대화방을 열면 안 읽은 메시지를 읽음으로 */
    readRoom(roomId: RoomId) {
      inPair(roomId, (d) => markRoomRead(d, roomId));
    },

    /** 메시지 지우기 (C-08 하나, C-09 마지막 답장 여러 개) */
    deleteMessages(roomId: RoomId, ids: readonly MessageId[]) {
      inPair(roomId, (d) => deleteMessages(d, ids));
    },

    /** 새 대화방. 페어에 첫 인사가 있으면 캐릭터가 먼저 말한다 (M-03) */
    createRoom,

    /**
     * 메모 쓰기·고치기 (X-02). 번호가 없으면 새로 만든다. 비어 있으면 지운다.
     * 저장한(또는 지운) 메모 번호를 돌려준다.
     */
    saveMemo(phoneId: PhoneId, fields: { id?: MemoId; title: string; body: string }): MemoId {
      const id = fields.id ?? (newId() as MemoId);
      const memo: Memo = {
        id,
        phoneId,
        title: fields.title.trim(),
        body: fields.body,
        updatedAt: Date.now(),
      };
      store.change((d) => saveMemo(d, memo), { memos: phoneId });
      return id;
    },

    /** 메모 지우기 */
    deleteMemo(phoneId: PhoneId, id: MemoId) {
      store.change((d) => removeMemo(d, id), { memos: phoneId });
    },

    /** 대화방 이름 바꾸기 (C-02) */
    renameRoom(roomId: RoomId, title: string) {
      inPair(roomId, (d) => renameRoom(d, roomId, title));
    },

    /** 대화방 비우기 (C-12). 방과 이름은 남고, 페어에 첫 인사가 있으면 그 인사부터 다시 시작한다 */
    clearRoom(roomId: RoomId) {
      const pairId = pairOf(roomId);
      const greeting = store
        .getSnapshot()
        ?.pairs.find((p) => p.id === pairId)
        ?.greeting.trim();
      inPair(roomId, (d) => {
        const cleared = clearRoom(d, roomId);
        return greeting ? addMessage(cleared, message(roomId, "character", greeting)) : cleared;
      });
    },

    /** 대화방 지우기 (C-02). 페어의 마지막 방이면 지우지 않고 false */
    deleteRoom(roomId: RoomId): boolean {
      const before = store.getSnapshot();
      inPair(roomId, (d) => removeRoom(d, roomId));
      return store.getSnapshot() !== before;
    },

    /** 캐릭터 만들기·고치기 (M-01). 번호가 없으면 새로 만들고, 그 번호를 돌려준다 */
    saveCharacter(fields: Omit<Character, "id" | "updatedAt"> & { id?: CharacterId }): CharacterId {
      const id = fields.id ?? (newId() as CharacterId);
      const next: Character = { ...fields, id, updatedAt: Date.now() };
      store.change((d) => saveCharacter(d, next), { common: "characters" });
      return id;
    },

    /** 캐릭터 지우기. 페어가 쓰는 중이면 지우지 않고 false */
    deleteCharacter(id: CharacterId): boolean {
      const before = store.getSnapshot();
      store.change((d) => removeCharacter(d, id), { common: "characters" });
      return store.getSnapshot() !== before;
    },

    /** 나 만들기·고치기 (M-02) */
    savePersona(fields: Omit<Persona, "id" | "updatedAt"> & { id?: PersonaId }): PersonaId {
      const id = fields.id ?? (newId() as PersonaId);
      const next: Persona = { ...fields, id, updatedAt: Date.now() };
      store.change((d) => savePersona(d, next), { common: "personas" });
      return id;
    },

    /** 나 지우기. 페어가 쓰는 중이면 지우지 않고 false */
    deletePersona(id: PersonaId): boolean {
      const before = store.getSnapshot();
      store.change((d) => removePersona(d, id), { common: "personas" });
      return store.getSnapshot() !== before;
    },

    /** 페어 고치기 (M-03) */
    savePair(pair: Pair) {
      const next = { ...pair, updatedAt: Date.now() };
      store.change((d) => savePair(d, next), { common: "pairs" });
    },

    /** 새 페어를 만들어 폰에 담는다 (M-03 · M-04). 만든 페어 번호를 돌려준다 */
    createPair(phoneId: PhoneId, fields: NewPairFields): PairId {
      const pair = freshPair(fields, Date.now());
      store.change(
        (d) => createPairInPhone(d, phoneId, pair),
        [{ common: "pairs" }, { common: "phones" }],
      );
      // 첫 대화방도 같이 만든다. 첫 인사가 있으면 캐릭터가 먼저 말해 둔다
      if (store.getSnapshot()?.pairs.some((p) => p.id === pair.id)) createRoom(pair.id, "");
      return pair.id;
    },

    /** 있는 페어를 폰 친구 목록 맨 아래에 담는다 */
    addPairToPhone(phoneId: PhoneId, pairId: PairId) {
      store.change((d) => addPairToPhone(d, phoneId, pairId), { common: "phones" });
    },

    /** 폰에서 뺀다. 페어와 대화는 남는다 */
    removePairFromPhone(phoneId: PhoneId, pairId: PairId) {
      store.change((d) => removePairFromPhone(d, phoneId, pairId), { common: "phones" });
    },

    /** 폰 안 페어 순서를 한 칸 옮긴다 */
    movePair(phoneId: PhoneId, pairId: PairId, by: -1 | 1) {
      store.change((d) => movePairInPhone(d, phoneId, pairId, by), { common: "phones" });
    },

    /**
     * 새 폰 (M-04). 첫 페어는 있는 페어(pairId)를 담거나 새로 만든다(newPair).
     * 빈 폰은 만들지 않는다. 만든 폰 번호를 돌려준다.
     */
    createPhone(f: {
      name: string;
      /** 통신사 이름. 화면에 더는 보이지 않아 새 폰은 빈 값 (옛 데이터 호환용) */
      carrier: string;
      colors: PhoneColors;
      pairId?: PairId;
      newPair?: NewPairFields;
    }): PhoneId {
      const now = Date.now();
      const pair = f.newPair ? freshPair(f.newPair, now) : undefined;
      const first = pair?.id ?? f.pairId;
      const phone: Phone = {
        id: newId() as PhoneId,
        name: f.name.trim(),
        carrier: f.carrier,
        colors: f.colors,
        iconPhotoId: null,
        pairIds: first ? [first] : [],
        passcode: "",
        updatedAt: now,
      };
      store.change(
        (d) => addPhone(d, phone, pair),
        pair ? [{ common: "pairs" }, { common: "phones" }] : { common: "phones" },
      );
      if (pair && store.getSnapshot()?.pairs.some((p) => p.id === pair.id)) {
        createRoom(pair.id, "");
      }
      return phone.id;
    },

    /** 폰의 첫 페어 번호 (새 폰을 만든 바로 뒤 그 페어를 찾을 때) */
    firstPairOf(phoneId: PhoneId): PairId | undefined {
      return store.getSnapshot()?.phones.find((p) => p.id === phoneId)?.pairIds[0];
    },

    /**
     * 폰 지우기 (X1·X2). 기본은 폰만: 담긴 페어와 대화는 남는다.
     * withPairs면 이 폰에만 있는 페어와 그 대화도 지운다. 다른 폰에도 담긴 페어, 캐릭터·나는 남는다.
     * 서버에는 저장 단위(폰 목록·페어 목록·메모·지운 페어 대화)로 알린다.
     */
    deletePhone(phoneId: PhoneId, withPairs = false) {
      const before = store.getSnapshot();
      const gone = withPairs && before ? pairsOnlyIn(before, phoneId) : [];
      store.change(
        (d) => (withPairs ? removePhoneAndPairs(d, phoneId) : removePhone(d, phoneId)),
        [
          { common: "phones" },
          { memos: phoneId },
          ...(gone.length ? [{ common: "pairs" } as const] : []),
          ...gone.map((pairRemoved) => ({ pairRemoved })),
        ],
      );
      // 그 폰 사진첩의 사진도 지운다 (사진은 따로 저장한다)
      void removePhonePhotos(phoneId).catch(() => {});
    },

    /** 페어 지우기: 대화방·메시지를 지우고 폰에서도 뺀다 */
    deletePair(pairId: PairId) {
      store.change(
        (d) => removePair(d, pairId),
        [{ common: "pairs" }, { common: "phones" }, { pairRemoved: pairId }],
      );
    },
  };
}

export type Actions = ReturnType<typeof createActions>;
