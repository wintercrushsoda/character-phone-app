import { connectPhotoSync, type PhotoSync } from "@app/photos";
import type { PhotoMeta } from "@core/photos";
import { recordsFor, scopeOf, toRecords } from "@core/sync";
import {
  removePairChat,
  replaceAll,
  saveCommon,
  savePairChat,
  savePhone,
  savePhoneMemos,
  saveUsage,
} from "../local";
import type { Backend } from "../types";
import { SyncEngine } from "./engine";

/**
 * ② 내 서버: 이 기기(localStorage)에 바로 저장하고, 서버와 기록 단위로 맞춘다 (D-03, engine.ts).
 * 다른 기기에서 바뀐 것은 subscribe로 저장통에 알린다.
 */
export function createRemoteBackend(): Backend {
  const sync = new SyncEngine();
  return {
    kind: "remote",
    async status() {
      try {
        const res = await fetch("/api/health");
        const body = (await res.json()) as { ok?: boolean };
        return body.ok
          ? { ok: true, label: "내 서버에 연결됨" }
          : { ok: false, label: "서버가 응답했지만 상태가 이상해요" };
      } catch {
        return { ok: false, label: "서버에 연결하지 못했어요" };
      }
    },
    async load() {
      const data = await sync.start();
      connectPhotoSync(photoIndex(sync));
      return data;
    },
    subscribe: (fn) => sync.subscribe(fn),
    async savePhone(phone) {
      savePhone(phone);
      sync.record(scopeOf.phone(phone.id), recordsFor.phone(phone));
    },
    async savePairChat(pairId, rooms, messages) {
      savePairChat(pairId, rooms, messages);
      sync.record(scopeOf.pairChat(pairId), recordsFor.pairChat(pairId, rooms, messages));
    },
    async saveCommon(part, list) {
      saveCommon(part, list);
      sync.record(scopeOf.list(part), recordsFor.list(part, list));
    },
    async removePairChat(pairId) {
      removePairChat(pairId);
      sync.record(scopeOf.pairChat(pairId), new Map());
    },
    async savePhoneMemos(phoneId, memos) {
      savePhoneMemos(phoneId, memos);
      sync.record(scopeOf.memos(phoneId), recordsFor.memos(phoneId, memos));
    },
    async saveUsage(days, limit) {
      saveUsage(days, limit);
      sync.record(scopeOf.usage(), recordsFor.usage(days, limit));
    },
    async replaceAll(data, photos) {
      replaceAll(data);
      const next = toRecords(data);
      for (const p of photos) next.set(photoRecordKey(p.phoneId, p.id), p);
      sync.replaceAll(next);
    },
  };
}

/** 사진 목록을 동기화 기록(photo:<주인>:<번호>)으로 (결정 0018, app/photos/sync.ts) */
const photoRecordKey = (owner: string, id: string) => `photo:${owner}:${id}`;

function photoIndex(sync: SyncEngine): PhotoSync {
  const key = photoRecordKey;
  return {
    list: (owner) => sync.records(`photo:${owner}:`).map(([, v]) => v as PhotoMeta),
    get: (owner, id) =>
      (sync.records(key(owner, id)).find(([k]) => k === key(owner, id))?.[1] as PhotoMeta) ?? null,
    put: (meta) => sync.setExtra(key(meta.phoneId, meta.id), meta),
    remove: (owner, id) => sync.setExtra(key(owner, id), null),
    isUsed(owner, id) {
      if (owner !== "common") return sync.has(`phone:${owner}`);
      return [...sync.records("character:"), ...sync.records("persona:")].some(
        ([, v]) => (v as { photoId?: string | null }).photoId === id,
      );
    },
    subscribe: (fn) => sync.onRecords(fn),
  };
}
