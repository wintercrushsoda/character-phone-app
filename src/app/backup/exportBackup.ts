import { collectPhotosForBackup } from "@app/photos";
import { type BackupPhoto, backupFileName, makeBackup, summarize } from "@core/backup";
import type { AccountData } from "@core/types";
import { blobToDataUrl, downloadText } from "./file";
import { markBackedUp } from "./memory";
import { BACKUP_MODE } from "./status";

/** 내보내는 중 알림. photos = 사진 모으는 중(done/total), file = 파일 만드는 중 */
export type ExportProgress =
  | { step: "photos"; done: number; total: number }
  | { step: "file"; total: number };

/**
 * 전체 백업 내보내기 (D-04). 계정 데이터 + 사진을 파일 하나로 내려받게 한다.
 * AI 키·설치 비밀번호는 담지 않는다. signal로 그만둘 수 있다 (그만두면 AbortError).
 */
export async function exportBackup(
  data: AccountData,
  opts: { onProgress?: (p: ExportProgress) => void; signal?: AbortSignal } = {},
) {
  const { onProgress, signal } = opts;
  const stopIfAsked = () => signal?.throwIfAborted();
  let total = 0;
  const raw = await collectPhotosForBackup(
    data.phones.map((p) => p.id),
    (done, all) => {
      total = all;
      stopIfAsked();
      onProgress?.({ step: "photos", done, total: all });
    },
  );
  stopIfAsked();
  onProgress?.({ step: "file", total });
  const photos: BackupPhoto[] = [];
  for (const p of raw) {
    stopIfAsked();
    photos.push({
      owner: p.phoneId,
      id: p.id,
      addedAt: p.addedAt,
      width: p.width,
      height: p.height,
      ...(p.crop ? { crop: p.crop } : {}),
      full: p.full ? await blobToDataUrl(p.full) : "",
      thumb: await blobToDataUrl(p.thumb),
    });
  }
  stopIfAsked();
  const now = Date.now();
  const file = makeBackup(data, photos, now, BACKUP_MODE);
  downloadText(backupFileName(now), JSON.stringify(file));
  const summary = summarize(file);
  markBackedUp(now, summary);
  return summary;
}
