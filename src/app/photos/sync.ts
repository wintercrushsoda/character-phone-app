import type { Crop, PhotoMeta } from "@core/photos";
import { COMMON, deleteRecord, hasBlob, listAllRecords, type PhotoRecord, putRecord } from "./db";

/**
 * ② 내 서버에서 사진 맞추기 (결정 0018, D-03).
 * - 사진 목록(정보)은 동기화 기록 `photo:<주인>:<번호>`로 다른 기기에 간다 (주인 = 폰ID 또는 common)
 * - 사진 내용은 `/api/photos/<주인>/<번호>/<full|thumb>`로 올리고 받는다
 * - 지운 사진은 기록을 null로 바꾸면 서버가 내용도 지운다
 * 저장 담당(backend/remote)이 시작할 때 `connectPhotoSync`로 이어 준다. ① 바로 쓰기에는 없다.
 */
export interface PhotoSync {
  list(owner: string): PhotoMeta[];
  get(owner: string, id: string): (PhotoMeta & { crop?: Crop }) | null;
  put(meta: PhotoMeta & { crop?: Crop }): void;
  remove(owner: string, id: string): void;
  /** 이 사진을 쓰는 곳이 계정에 있는지 (폰이 있거나, 캐릭터·나가 이 사진을 쓰는지) */
  isUsed(owner: string, id: string): boolean;
  subscribe(fn: () => void): () => void;
}

let sync: PhotoSync | null = null;
const listeners = new Set<() => void>();

export function connectPhotoSync(s: PhotoSync) {
  sync = s;
  s.subscribe(() => {
    for (const fn of listeners) fn();
    kickUploads();
  });
  window.addEventListener("online", () => kickUploads());
  kickUploads();
  for (const fn of listeners) fn();
}

export const photoSync = () => sync;

/** 사진 목록이 서버 쪽에서 바뀌면 */
export function onPhotoSync(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const url = (owner: string, id: string, size: "full" | "thumb") =>
  `/api/photos/${encodeURIComponent(owner)}/${encodeURIComponent(id)}/${size}`;

/** 서버에서 사진 내용 받기. 없거나 못 받으면 null */
export async function downloadPhoto(
  owner: string,
  id: string,
  size: "full" | "thumb",
): Promise<Blob | null> {
  if (!sync) return null;
  try {
    const res = await fetch(url(owner, id, size), { credentials: "same-origin" });
    if (!res.ok) return null;
    return await res.blob();
  } catch {
    return null;
  }
}

// ── 올리기 ───────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;

/** 아직 안 올린 사진을 찾아 올린다 (조금 모았다가) */
export function kickUploads() {
  if (!sync) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    running ??= uploadAll().finally(() => {
      running = null;
    });
  }, 500);
}

async function uploadAll() {
  const s = sync;
  if (!s) return;
  const rows = await listAllRecords().catch(() => [] as PhotoRecord[]);
  for (const r of rows) {
    const owner = r.phoneId;
    if (r.uploaded) {
      // 다른 기기에서 지운 사진은 이 기기 사본도 지운다
      if (r.uploaded === true && !s.get(owner, r.id))
        await deleteRecord(owner, r.id).catch(() => {});
      continue;
    }
    // 아직 쓰는 곳이 없는 사진(저장 전 프로필 사진, 이 계정에 없는 폰)은 두고 본다
    if (!s.isUsed(owner, r.id)) continue;
    if (!hasBlob(r.full) || !hasBlob(r.thumb)) continue;
    const result = await upload(owner, r);
    if (result === "offline") return;
    await putRecord({ ...r, uploaded: result === "too-big" ? "too-big" : true });
    if (!s.get(owner, r.id)) {
      s.put({
        id: r.id,
        phoneId: owner,
        addedAt: r.addedAt,
        width: r.width,
        height: r.height,
        ...(r.crop ? { crop: r.crop } : {}),
      });
    }
  }
}

async function upload(owner: string, r: PhotoRecord): Promise<"ok" | "too-big" | "offline"> {
  for (const size of ["thumb", "full"] as const) {
    try {
      const res = await fetch(url(owner, r.id, size), {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "image/jpeg" },
        body: r[size],
      });
      if (res.status === 413) return "too-big";
      if (!res.ok) return "offline";
    } catch {
      return "offline";
    }
  }
  return "ok";
}

export { COMMON };
