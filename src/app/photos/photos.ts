import type { Crop, PhotoMeta } from "@core/photos";
import { useEffect, useState } from "react";
import {
  COMMON,
  deletePhoneRecords,
  deleteRecord,
  getRecord,
  hasBlob,
  listRecords,
  type PhotoRecord,
  putRecord,
  recordKey,
} from "./db";
import { cropSquare, shrinkPhoto } from "./shrink";
import { downloadPhoto, kickUploads, onPhotoSync, photoSync } from "./sync";

/** 폰마다 사진이 바뀌면 알린다 (사진첩·대화방·배경이 같이 다시 그린다) */
const listeners = new Set<(phoneId: string) => void>();
const changed = (phoneId: string) => {
  for (const fn of listeners) fn(phoneId);
};

/** 보여 주려고 만든 사진 주소. 같은 사진은 한 번만 만든다 */
const urls = new Map<string, Promise<string | null>>();
const urlKey = (phoneId: string, id: string, size: PhotoSize) =>
  `${recordKey(phoneId, id)}:${size}`;

export type PhotoSize = "full" | "thumb";

const newId = () => crypto.randomUUID().slice(0, 12);

/** 기기의 사진 고르기 창을 연다. 고르지 않고 닫으면 빈 목록 */
export function pickImages(multiple = true): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = multiple;
    input.addEventListener("change", () => resolve([...(input.files ?? [])]));
    input.addEventListener("cancel", () => resolve([]));
    input.click();
  });
}

/** 사진을 줄여서 이 폰 사진첩에 넣는다. 못 읽은 파일은 건너뛰고, 넣은 것만 돌려준다 */
export async function addPhotos(phoneId: string, files: readonly Blob[]): Promise<PhotoMeta[]> {
  const added: PhotoMeta[] = [];
  const now = Date.now();
  for (const [i, file] of files.entries()) {
    try {
      const s = await shrinkPhoto(file);
      const id = newId();
      // 여러 장을 한 번에 넣어도 고른 순서가 지켜지게 1ms씩 차이를 둔다
      const meta: PhotoMeta = { id, phoneId, addedAt: now + i, width: s.width, height: s.height };
      await putRecord({ ...meta, key: recordKey(phoneId, id), full: s.full, thumb: s.thumb });
      // ② 내 서버: 목록은 바로 다른 기기에 알리고, 내용은 뒤에서 올린다
      photoSync()?.put(meta);
      added.push(meta);
    } catch {
      // 사진이 아닌 파일이나 브라우저가 못 여는 형식
    }
  }
  if (added.length) {
    changed(phoneId);
    kickUploads();
  }
  return added;
}

export async function removePhoto(phoneId: string, id: string): Promise<void> {
  await deleteRecord(phoneId, id);
  // ② 내 서버: 기록을 지우면 서버가 내용도 지운다 (결정 0018-6)
  const sync = photoSync();
  if (sync?.get(phoneId, id)) sync.remove(phoneId, id);
  for (const size of ["full", "thumb"] as const) {
    const k = urlKey(phoneId, id, size);
    const u = urls.get(k);
    urls.delete(k);
    void u?.then((url) => url && URL.revokeObjectURL(url));
  }
  changed(phoneId);
}

/** 폰을 지울 때 */
export async function removePhonePhotos(phoneId: string): Promise<void> {
  await deletePhoneRecords(phoneId);
  const sync = photoSync();
  for (const p of sync?.list(phoneId) ?? []) sync?.remove(phoneId, p.id);
  changed(phoneId);
}

/** 사진 내용 (AI에게 보낼 때) */
export async function photoBlob(phoneId: string, id: string): Promise<Blob | null> {
  return blobOf(phoneId, id, "full");
}

/**
 * 사진 내용 한 크기. 이 기기에 없으면 (② 내 서버) 서버에서 받아 이 기기에 넣어 둔다.
 * 다른 기기가 막 넣어서 아직 올라가는 중이면 null.
 */
export async function blobOf(phoneId: string, id: string, size: PhotoSize): Promise<Blob | null> {
  const r = await getRecord(phoneId, id).catch(() => undefined);
  if (r && hasBlob(r[size])) return r[size];
  const got = await downloadPhoto(phoneId, id, size);
  if (!got) return null;
  const meta = photoSync()?.get(phoneId, id);
  const base: PhotoRecord = r ?? {
    key: recordKey(phoneId, id),
    id,
    phoneId,
    addedAt: meta?.addedAt ?? Date.now(),
    width: meta?.width ?? 0,
    height: meta?.height ?? 0,
    full: new Blob(),
    thumb: new Blob(),
    ...(meta?.crop ? { crop: meta.crop } : {}),
  };
  await putRecord({ ...base, [size]: got, uploaded: true }).catch(() => {});
  return got;
}

function loadUrl(phoneId: string, id: string, size: PhotoSize): Promise<string | null> {
  const k = urlKey(phoneId, id, size);
  let u = urls.get(k);
  if (!u) {
    u = blobOf(phoneId, id, size)
      .then((b) => (b ? URL.createObjectURL(b) : null))
      .catch(() => null);
    urls.set(k, u);
    // 없는 사진이면 다음에 다시 찾아본다 (다른 탭에서 넣었을 수 있다)
    void u.then((url) => url === null && urls.delete(k));
  }
  return u;
}

/** 이 폰 사진 목록. 읽는 중이면 null */
export function usePhotos(phoneId: string): PhotoMeta[] | null {
  const [list, setList] = useState<PhotoMeta[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => {
      // ② 내 서버: 목록은 동기화 기록에서 (다른 기기가 넣은 사진도 보인다)
      const sync = photoSync();
      if (sync) return void setList(sync.list(phoneId));
      listRecords(phoneId)
        .then((l) => alive && setList(l))
        .catch(() => alive && setList([]));
    };
    load();
    const on = (id: string) => id === phoneId && load();
    listeners.add(on);
    const stop = onPhotoSync(load);
    return () => {
      alive = false;
      listeners.delete(on);
      stop();
    };
  }, [phoneId]);
  return list;
}

/** 사진 한 장을 보여 줄 주소. 읽는 중이거나 없으면 null */
export function usePhotoUrl(phoneId: string, id: string | null, size: PhotoSize): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    setUrl(null);
    if (!id) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // ② 내 서버: 다른 기기가 막 넣은 사진은 아직 올라가는 중일 수 있어서 조금씩 늦춰 가며 다시 받아 본다
    const tryLoad = (attempt: number) => {
      void loadUrl(phoneId, id, size).then((u) => {
        if (!alive) return;
        if (u) setUrl(u);
        else if (photoSync() && attempt < RETRY_MS.length)
          timer = setTimeout(() => tryLoad(attempt + 1), RETRY_MS[attempt]);
      });
    };
    tryLoad(0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [phoneId, id, size]);
  return url;
}

const RETRY_MS = [1000, 2000, 4000, 8000, 16000];

/** 프로필 사진 정사각형 크기 (가장 큰 자리 104px를 고해상도 화면에서도 또렷하게) */
const FACE_SIDE = 512;

/** 맞추기 화면에 띄울 사진: 기기에서 고른 파일을 줄인 것 */
export interface CropSource {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  crop?: Crop;
}

/** 기기에서 고른 사진을 맞추기 화면에 띄울 수 있게 줄인다 */
export async function prepareCrop(file: Blob): Promise<CropSource> {
  const s = await shrinkPhoto(file);
  return { blob: s.full, url: URL.createObjectURL(s.full), width: s.width, height: s.height };
}

/** 저장해 둔 프로필 사진을 다시 맞추기 위해 원본을 꺼낸다 */
export async function profileSource(id: string): Promise<CropSource | null> {
  const full = await blobOf(COMMON, id, "full");
  const r = await getRecord(COMMON, id).catch(() => undefined);
  if (!full || !r) return null;
  return {
    blob: full,
    url: URL.createObjectURL(full),
    width: r.width,
    height: r.height,
    crop: r.crop,
  };
}

/**
 * 프로필 사진(캐릭터·나, 시안 H4)을 새 번호로 저장한다. 원본과 맞춘 정사각형을 같이 넣는다.
 * 저장 버튼을 누르기 전에도 넣어 두고, 저장하지 않고 나가면 그 번호는 쓰이지 않는다.
 */
export async function saveProfilePhoto(src: CropSource, crop: Crop): Promise<string> {
  const id = newId();
  const face = await cropSquare(src.blob, crop, FACE_SIDE);
  await putRecord({
    key: recordKey(COMMON, id),
    id,
    phoneId: COMMON,
    addedAt: Date.now(),
    width: src.width,
    height: src.height,
    full: src.blob,
    thumb: face,
    crop,
  });
  // ② 내 서버: 캐릭터·나를 저장해서 이 사진을 쓰게 되면 올린다
  kickUploads();
  return id;
}

/**
 * 테마 그림처럼 앨범에 보이지 않는 공용 그림을 저장한다 (카카오톡 테마의 대화방 바탕 등).
 * 투명한 곳을 살리려고 받은 그림(PNG·WebP)을 그대로 넣는다. 번호를 돌려준다.
 */
export async function saveCommonImage(blob: Blob, width: number, height: number): Promise<string> {
  const id = newId();
  await putRecord({
    key: recordKey(COMMON, id),
    id,
    phoneId: COMMON,
    addedAt: Date.now(),
    width,
    height,
    full: blob,
    thumb: blob,
  });
  kickUploads();
  return id;
}

/** 공용 그림 주소 (saveCommonImage로 넣은 것) */
export function useCommonImage(id: string | null | undefined): string | null {
  return usePhotoUrl(COMMON, id ?? null, "full");
}

/** 더 쓰지 않는 프로필 사진을 지운다 */
export function removeProfilePhoto(id: string): Promise<void> {
  return removePhoto(COMMON, id);
}

/** 프로필 사진(맞춘 정사각형) 주소 */
export function useProfilePhoto(id: string | null | undefined): string | null {
  return usePhotoUrl(COMMON, id ?? null, "thumb");
}
