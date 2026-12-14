import type { BackupSummary } from "@core/backup";

/**
 * 이 기기에서 마지막으로 백업한 시각 · 그때 담은 숫자 · 처음 쓴 시각 · "나중에" (D-05).
 * 백업 파일은 이 기기에 내려받으니 기기마다 따로 센다.
 */
const KEY = "cp:backup:v1";

export interface BackupMemory {
  lastBackupAt: number | null;
  /** 마지막 백업에 담은 것 (백업 화면 카드 아래 줄) */
  last: BackupSummary | null;
  since: number;
  snoozedUntil: number | null;
}

const listeners = new Set<() => void>();
let cached: BackupMemory | null = null;

export function readBackupMemory(): BackupMemory {
  if (cached) return cached;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<BackupMemory> | null;
    if (raw && typeof raw.since === "number") {
      cached = {
        lastBackupAt: typeof raw.lastBackupAt === "number" ? raw.lastBackupAt : null,
        last: raw.last && typeof raw.last === "object" ? raw.last : null,
        since: raw.since,
        snoozedUntil: typeof raw.snoozedUntil === "number" ? raw.snoozedUntil : null,
      };
      return cached;
    }
  } catch {
    // 망가진 값은 처음부터
  }
  const fresh: BackupMemory = {
    lastBackupAt: null,
    last: null,
    since: Date.now(),
    snoozedUntil: null,
  };
  write(fresh);
  return fresh;
}

function write(m: BackupMemory) {
  cached = m;
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    // 저장이 막힌 브라우저에서는 이번 실행 동안만 기억한다
  }
  for (const fn of listeners) fn();
}

export function subscribeBackupMemory(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function markBackedUp(now: number, last: BackupSummary) {
  write({ ...readBackupMemory(), lastBackupAt: now, last, snoozedUntil: null });
}

export function snoozeBackup(until: number) {
  write({ ...readBackupMemory(), snoozedUntil: until });
}
