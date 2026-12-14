import type { AccountData } from "@core/types";
import {
  BACKUP_APP,
  BACKUP_EXT,
  BACKUP_VERSION,
  type BackupFile,
  type BackupPhoto,
  type BackupSummary,
} from "./format";

/** 프로필 사진 주인 이름 (app/photos의 COMMON과 같다) */
export const COMMON_OWNER = "common";

/**
 * 백업 파일 내용을 만든다. 지금 있는 폰의 사진과 프로필 사진만 담는다
 * (지운 폰의 남은 사진은 빼서 파일을 줄인다).
 */
export function makeBackup(
  data: AccountData,
  photos: readonly BackupPhoto[],
  now: number,
  from: BackupFile["from"],
): BackupFile {
  const owners = new Set<string>([COMMON_OWNER, ...data.phones.map((p) => p.id)]);
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    createdAt: now,
    from,
    data,
    photos: photos.filter((p) => owners.has(p.owner)),
  };
}

/** 파일 이름: character-phone-2026-12-14.cpbackup.json (그 기기 날짜 기준) */
export function backupFileName(now: number): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${BACKUP_APP}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}${BACKUP_EXT}`;
}

export function summarize(file: BackupFile): BackupSummary {
  const { data } = file;
  return {
    createdAt: file.createdAt,
    phones: data.phones.length,
    characters: data.characters.length,
    personas: data.personas.length,
    pairs: data.pairs.length,
    messages: data.messages.filter((m) => !m.deleted).length,
    memos: data.memos.length,
    photos: file.photos.length,
  };
}
