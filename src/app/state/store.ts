import type { Backend, CommonPart } from "@app/backend";
import type { Crop, PhotoMeta } from "@core/photos";
import type { AccountData, PairId, PhoneId } from "@core/types";

/** 바꾼 뒤 어느 저장 칸을 다시 쓸지. 결정 0006대로 칸이 나뉘어 있어서 바뀐 칸만 쓴다. */
export type Saving =
  | { phone: PhoneId }
  | { pair: PairId }
  | { common: CommonPart }
  /** 지운 페어의 대화 칸 없애기 */
  | { pairRemoved: PairId }
  /** 폰 하나의 메모 칸 */
  | { memos: PhoneId }
  /** AI 사용량·비용 한도 */
  | { usage: true };

/**
 * 계정 데이터를 한곳에서 들고 있는 저장통.
 * 화면은 여기서 읽기만 하고, 바꿀 때는 actions.ts의 이름 붙은 동작을 거친다.
 * 그래서 "데이터가 어디서 바뀌는지"를 찾을 때 actions.ts 한 파일만 보면 된다.
 */
export interface AccountStore {
  /** 지금 데이터. 불러오는 동안은 null */
  getSnapshot(): AccountData | null;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  /** 데이터를 바꾸고 화면에 알린 뒤, 바뀐 칸을 저장한다 */
  change(update: (data: AccountData) => AccountData, saving: Saving | readonly Saving[]): void;
  /** 데이터를 통째로 바꾼다 (백업 불러오기). 사진 내용은 부르는 쪽이 먼저 넣는다 */
  replaceAll(next: AccountData, photos: (PhotoMeta & { crop?: Crop })[]): Promise<void>;
  /** 저장 담당 종류 (불러오기 전이면 null) */
  kind(): Backend["kind"] | null;
}

export function createAccountStore(open: () => Promise<Backend>): AccountStore {
  let data: AccountData | null = null;
  let backend: Backend | null = null;
  let loading: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const save = (d: AccountData, saving: Saving) => {
    if (!backend) return;
    if ("common" in saving) {
      void backend.saveCommon(saving.common, d[saving.common]);
      return;
    }
    if ("pairRemoved" in saving) {
      void backend.removePairChat(saving.pairRemoved);
      return;
    }
    if ("memos" in saving) {
      void backend.savePhoneMemos(
        saving.memos,
        d.memos.filter((m) => m.phoneId === saving.memos),
      );
      return;
    }
    if ("usage" in saving) {
      void backend.saveUsage(d.usage ?? [], d.spendLimit ?? null);
      return;
    }
    if ("phone" in saving) {
      const phone = d.phones.find((p) => p.id === saving.phone);
      if (phone) void backend.savePhone(phone);
      return;
    }
    const rooms = d.rooms.filter((r) => r.pairId === saving.pair);
    const ids = new Set(rooms.map((r) => r.id));
    void backend.savePairChat(
      saving.pair,
      rooms,
      d.messages.filter((m) => ids.has(m.roomId)),
    );
  };

  return {
    getSnapshot: () => data,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load() {
      // 개발 모드(StrictMode)에서 두 번 불려도 한 번만 불러온다
      loading ??= open().then(async (b) => {
        backend = b;
        data = await b.load();
        for (const l of listeners) l();
        // 다른 기기에서 바뀌면 그대로 바꿔 그린다 (저장은 저장 담당이 이미 했다)
        b.subscribe?.((next) => {
          data = next;
          for (const l of listeners) l();
        });
      });
      return loading;
    },
    change(update, saving) {
      if (!data) return;
      const next = update(data);
      if (next === data) return;
      data = next;
      for (const l of listeners) l();
      for (const s of Array.isArray(saving) ? saving : [saving]) save(next, s as Saving);
    },
    async replaceAll(next, photos) {
      if (!backend) throw new Error("not loaded");
      await backend.replaceAll(next, photos);
      data = next;
      for (const l of listeners) l();
    },
    kind: () => backend?.kind ?? null,
  };
}
