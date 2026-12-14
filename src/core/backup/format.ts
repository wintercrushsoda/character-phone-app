import type { AccountData } from "@core/types";

/**
 * 전체 백업 파일의 모양 (D-04). 글자(JSON) 파일 하나에 계정 데이터와 사진을 모두 담는다.
 * - AI 키·설치 비밀번호 같은 비밀값은 담지 않는다. 파일이 돌아다니다 새도 키는 안전하게.
 * - 화면 취향(밝음/어두움, 메뉴 순서)은 기기마다 다를 수 있어서 담지 않는다.
 */

/** 이 앱이 만든 파일인지 알아보는 표시 */
export const BACKUP_APP = "character-phone";
/** 파일 모양 번호. 모양이 바뀌면 올리고, 옛 번호를 읽는 길을 남긴다 */
export const BACKUP_VERSION = 1;
export const BACKUP_EXT = ".cpbackup.json";

/** 사진 한 장. 내용은 data URL(글자로 바꾼 그림)로 담는다 */
export interface BackupPhoto {
  /** 사진이 들어 있는 폰ID. 캐릭터·나 프로필 사진은 "common" */
  owner: string;
  id: string;
  addedAt: number;
  width: number;
  height: number;
  /** 프로필 사진을 맞춘 값 */
  crop?: { x: number; y: number; zoom: number };
  /** 원본. 이 기기에 받아 두지 않은 사진이면 빈 글자 */
  full: string;
  /** 작은 그림 */
  thumb: string;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  /** 만든 시각 */
  createdAt: number;
  /** 어느 모드에서 만들었는지 (① local / ② remote). 안내 글귀에만 쓴다 */
  from: "local" | "remote";
  data: AccountData;
  photos: BackupPhoto[];
}

/** 불러오기 확인 창에 보여 줄 숫자 */
export interface BackupSummary {
  createdAt: number;
  phones: number;
  characters: number;
  personas: number;
  pairs: number;
  messages: number;
  memos: number;
  photos: number;
}
