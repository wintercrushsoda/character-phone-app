import type { Crop, PhotoMeta } from "@core/photos";
import {
  COMMON,
  clearRecords,
  hasBlob,
  listAllRecords,
  type PhotoRecord,
  putRecord,
  recordKey,
} from "./db";
import { blobOf } from "./photos";
import { kickUploads, photoSync } from "./sync";

/** 백업에 담을 사진 한 장 (내용은 Blob 그대로. 글자로 바꾸기는 app/backup이 한다) */
export interface PhotoForBackup extends PhotoMeta {
  crop?: Crop;
  /** 받지 못한 원본은 null */
  full: Blob | null;
  thumb: Blob;
}

/**
 * 백업할 사진을 모은다 (D-04). 주인(폰ID·common)마다
 * - ② 내 서버: 동기화 목록 기준. 이 기기에 없는 사진은 서버에서 받아 온다
 * - ① 바로 쓰기: 이 기기 IndexedDB 기준
 * 작은 그림조차 못 받은 사진은 뺀다.
 */
export async function collectPhotosForBackup(
  phoneIds: readonly string[],
  onProgress?: (done: number, total: number) => void,
): Promise<PhotoForBackup[]> {
  const owners = [COMMON, ...phoneIds];
  const sync = photoSync();
  const metas: (PhotoMeta & { crop?: Crop })[] = sync
    ? owners.flatMap((o) => sync.list(o).map((m) => sync.get(o, m.id) ?? m))
    : (await listAllRecords().catch(() => [] as PhotoRecord[]))
        .filter((r) => owners.includes(r.phoneId) && hasBlob(r.thumb))
        .map(({ id, phoneId, addedAt, width, height, crop }) => ({
          id,
          phoneId,
          addedAt,
          width,
          height,
          ...(crop ? { crop } : {}),
        }));
  const out: PhotoForBackup[] = [];
  for (const [i, m] of metas.entries()) {
    const thumb = await blobOf(m.phoneId, m.id, "thumb");
    const full = await blobOf(m.phoneId, m.id, "full");
    if (thumb) out.push({ ...m, full, thumb });
    onProgress?.(i + 1, metas.length);
  }
  return out;
}

/**
 * 백업의 사진으로 이 기기 사진을 모두 바꾼다 (백업 불러오기).
 * ② 내 서버에서는 "아직 안 올림"으로 넣어서, 목록 기록이 바뀐 뒤 뒤에서 서버로 올라간다.
 * 사진 목록 기록은 저장 담당(backend.replaceAll)이 바꾼다.
 */
export async function replaceAllPhotos(photos: readonly PhotoForBackup[]): Promise<void> {
  await clearRecords();
  for (const p of photos) {
    await putRecord({
      key: recordKey(p.phoneId, p.id),
      id: p.id,
      phoneId: p.phoneId,
      addedAt: p.addedAt,
      width: p.width,
      height: p.height,
      ...(p.crop ? { crop: p.crop } : {}),
      full: p.full ?? new Blob(),
      thumb: p.thumb,
      uploaded: false,
    });
  }
  kickUploads();
}
