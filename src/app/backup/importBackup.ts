import { replaceAllPhotos } from "@app/photos";
import {
  BACKUP_EXT,
  type BackupFile,
  type BackupSummary,
  type ParseFail,
  parseBackup,
  summarize,
} from "@core/backup";
import type { Crop, PhotoMeta } from "@core/photos";
import type { AccountData } from "@core/types";
import { dataUrlToBlob, pickFile } from "./file";

/** 백업 파일은 크게 잡아도 이보다 크지 않다 (사진 수백 장). 넘으면 읽지 않는다 */
const MAX_BYTES = 1024 * 1024 * 1024;

export type PickResult =
  | { ok: true; file: BackupFile; summary: BackupSummary }
  | { ok: false; reason: ParseFail | "too-big" }
  | null;

/** 백업 파일을 고르고 읽는다 (확인 창에 보여 줄 요약까지). 고르기를 취소하면 null */
export async function pickBackup(): Promise<PickResult> {
  const f = await pickFile(`${BACKUP_EXT},.json,application/json`);
  if (!f) return null;
  return readBackup(f);
}

export async function readBackup(f: Blob): Promise<Exclude<PickResult, null>> {
  if (f.size > MAX_BYTES) return { ok: false, reason: "too-big" };
  const res = parseBackup(await f.text());
  if (!res.ok) return res;
  return { ok: true, file: res.file, summary: summarize(res.file) };
}

/**
 * 고른 백업으로 지금 데이터를 모두 바꾼다 (주연님 결정: 합치지 않고 전부 바꾸기).
 * 사진을 먼저 넣고 데이터를 바꾼다. AI 키·설치 비밀번호는 그대로 둔다.
 * 끝나면 부르는 쪽이 화면을 새로 연다 (사진 주소 캐시를 비우려고).
 */
export async function applyBackup(
  file: BackupFile,
  replaceAll: (data: AccountData, photos: (PhotoMeta & { crop?: Crop })[]) => Promise<void>,
) {
  const photos = file.photos.map((p) => ({
    id: p.id,
    phoneId: p.owner,
    addedAt: p.addedAt,
    width: p.width,
    height: p.height,
    ...(p.crop ? { crop: p.crop } : {}),
    full: p.full ? dataUrlToBlob(p.full) : null,
    thumb: dataUrlToBlob(p.thumb),
  }));
  await replaceAllPhotos(photos);
  await replaceAll(
    file.data,
    photos.map(({ full: _f, thumb: _t, ...meta }) => meta),
  );
  // 새로 연 뒤 폰 관리 화면에서 "불러오기를 마쳤어요" 창을 띄운다
  sessionStorage.setItem(RESTORED_KEY, "1");
}

const RESTORED_KEY = "cp:backup:restored";

/** 방금 불러오기를 마쳤는지 (한 번 읽으면 지운다) */
export function takeRestoredFlag(): boolean {
  const on = sessionStorage.getItem(RESTORED_KEY) === "1";
  if (on) sessionStorage.removeItem(RESTORED_KEY);
  return on;
}
