import type { Backend } from "../types";
import {
  loadAll,
  removePairChat,
  replaceAll,
  saveCommon,
  savePairChat,
  savePhone,
  savePhoneMemos,
  saveUsage,
} from "./store";

export {
  loadAll,
  loadExisting,
  removePairChat,
  replaceAll,
  saveAll,
  saveCommon,
  savePairChat,
  savePhone,
  savePhoneMemos,
  saveUsage,
} from "./store";

/** ① 바로 쓰기: 이 브라우저 안에만 저장한다. 서버가 없다. */
export function createLocalBackend(): Backend {
  return {
    kind: "local",
    async status() {
      return { ok: true, label: "바로 쓰기 모드 (이 기기에만 저장)" };
    },
    async load() {
      return loadAll();
    },
    async savePhone(phone) {
      savePhone(phone);
    },
    async savePairChat(pairId, rooms, messages) {
      savePairChat(pairId, rooms, messages);
    },
    async saveCommon(part, list) {
      saveCommon(part, list);
    },
    async removePairChat(pairId) {
      removePairChat(pairId);
    },
    async savePhoneMemos(phoneId, memos) {
      savePhoneMemos(phoneId, memos);
    },
    async saveUsage(days, limit) {
      saveUsage(days, limit);
    },
    async replaceAll(data) {
      // 사진 목록은 이 기기 IndexedDB가 곧 목록이라 따로 적을 것이 없다
      replaceAll(data);
    },
  };
}
