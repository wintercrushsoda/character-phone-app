import { type Crop, type PhotoMeta, photoKey } from "@core/photos";

/**
 * 사진 저장소 (결정 0018). 브라우저 IndexedDB에 폰마다 넣는다.
 * localStorage(약 5MB, 글자만)와 달리 사진 파일을 그대로, 훨씬 많이 넣을 수 있다.
 * ② 내 서버 모드에서는 서버에도 올리고(sync.ts), 여기는 이 기기에서 바로 꺼내 쓰는 사본이 된다.
 * 다른 기기가 넣은 사진은 처음 볼 때 서버에서 받아 여기에 넣는다 (못 받은 크기는 빈 Blob).
 */

const DB_NAME = "cp-photos";
const STORE = "photos";

/** 저장하는 한 줄: 정보 + 원본(긴 쪽 2560px) + 작은 그림(320px) */
export interface PhotoRecord extends PhotoMeta {
  /** 저장 칸 이름 (phone:<폰ID>:photo:<번호>, 프로필 사진은 common:photo:<번호>) */
  key: string;
  full: Blob;
  /** 작은 그림. 프로필 사진은 맞춘 대로 자른 정사각형 */
  thumb: Blob;
  /** 프로필 사진을 맞춘 값 (다시 맞추기에 쓴다) */
  crop?: Crop;
  /** ② 내 서버에 올렸는지. 서버에서 받은 사진도 true. "too-big"은 서버 한도를 넘어 못 올림 */
  uploaded?: boolean | "too-big";
}

/** 받아 두지 않은 크기는 빈 Blob으로 둔다 */
export const hasBlob = (b: Blob | undefined): b is Blob => !!b && b.size > 0;

/** 프로필 사진(캐릭터·나)은 어느 폰 것도 아니라서 이 이름으로 넣는다 */
export const COMMON = "common";

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "key" });
      store.createIndex("phoneId", "phoneId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      opening = null;
      reject(req.error);
    };
  });
  return opening;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode: IDBTransactionMode) {
  return (await open()).transaction(STORE, mode).objectStore(STORE);
}

export const recordKey = (phoneId: string, id: string) =>
  phoneId === COMMON ? photoKey({ kind: "common" }, id) : photoKey({ kind: "phone", phoneId }, id);

/** 이 폰의 사진 정보 (내용 빼고) */
export async function listRecords(phoneId: string): Promise<PhotoMeta[]> {
  const store = await tx("readonly");
  const rows = await done(store.index("phoneId").getAll(phoneId) as IDBRequest<PhotoRecord[]>);
  return rows.map(({ id, phoneId: p, addedAt, width, height }) => ({
    id,
    phoneId: p,
    addedAt,
    width,
    height,
  }));
}

export async function putRecord(record: PhotoRecord): Promise<void> {
  await done((await tx("readwrite")).put(record));
}

export async function getRecord(phoneId: string, id: string): Promise<PhotoRecord | undefined> {
  return done((await tx("readonly")).get(recordKey(phoneId, id)) as IDBRequest<PhotoRecord>);
}

export async function deleteRecord(phoneId: string, id: string): Promise<void> {
  await done((await tx("readwrite")).delete(recordKey(phoneId, id)));
}

/** 폰을 지울 때 그 폰 사진을 모두 지운다 */
export async function deletePhoneRecords(phoneId: string): Promise<void> {
  const store = await tx("readwrite");
  const keys = await done(store.index("phoneId").getAllKeys(phoneId));
  await Promise.all(keys.map((k) => done(store.delete(k))));
}

/** 모든 사진 줄 (올릴 것 찾기) */
export async function listAllRecords(): Promise<PhotoRecord[]> {
  return done((await tx("readonly")).getAll() as IDBRequest<PhotoRecord[]>);
}

/** 사진을 모두 지운다 (백업 불러오기) */
export async function clearRecords(): Promise<void> {
  await done((await tx("readwrite")).clear());
}
