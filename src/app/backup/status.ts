import { daysSince, isBackupDue, snoozeUntil } from "@core/backup";
import { useSyncExternalStore } from "react";
import { type BackupMemory, readBackupMemory, snoozeBackup, subscribeBackupMemory } from "./memory";

/** 지금 쓰는 방식. ① 바로 쓰기 빌드면 local (빌드 때 정해진다) */
export const BACKUP_MODE: "local" | "remote" =
  import.meta.env.MODE === "quick" ? "local" : "remote";

export interface BackupStatus extends BackupMemory {
  /** 마지막 백업이 며칠 전인지. 한 번도 안 했으면 null */
  days: number | null;
  /** 기준(내 서버 30일 · 바로 쓰기 7일)을 넘겼는지. 메뉴 빨간 점 */
  over: boolean;
  /** 알림 알약을 띄울지 ("나중에" 동안은 false) */
  due: boolean;
  mode: typeof BACKUP_MODE;
}

/** 백업 상태. 백업하거나 "나중에"를 누르면 다시 그린다. now는 화면이 쓰는 지금 시각 */
export function useBackupStatus(now: number): BackupStatus {
  const m = useSyncExternalStore(subscribeBackupMemory, readBackupMemory);
  const base = { mode: BACKUP_MODE, now, lastBackupAt: m.lastBackupAt, since: m.since };
  return {
    ...m,
    days: daysSince(m.lastBackupAt, now),
    over: isBackupDue(base),
    due: isBackupDue({ ...base, snoozedUntil: m.snoozedUntil }),
    mode: BACKUP_MODE,
  };
}

/** 알림의 "나중에" */
export function snoozeBackupNudge(now = Date.now()) {
  snoozeBackup(snoozeUntil(now, BACKUP_MODE));
}
