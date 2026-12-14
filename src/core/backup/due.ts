/**
 * 백업한 지 오래되면 알림 (D-05).
 * ① 바로 쓰기는 브라우저 데이터를 지우면 다 사라져서 더 자주 알린다 (SERVICE.md).
 */
const DAY = 24 * 60 * 60 * 1000;
export const REMIND_DAYS = { local: 7, remote: 30 } as const;

/**
 * 알림을 띄울 때인지. lastBackupAt은 마지막 백업 시각, since는 이 기기에서 처음 쓴 시각
 * (한 번도 백업하지 않았으면 처음 쓴 날부터 센다). snoozedUntil은 "나중에"를 누른 뒤 다시 알릴 시각.
 */
export interface DueInput {
  mode: keyof typeof REMIND_DAYS;
  now: number;
  lastBackupAt: number | null;
  since: number;
  snoozedUntil?: number | null;
}

export function isBackupDue(opts: DueInput): boolean {
  const { mode, now, lastBackupAt, since, snoozedUntil } = opts;
  if (snoozedUntil && now < snoozedUntil) return false;
  const from = lastBackupAt ?? since;
  return now - from >= REMIND_DAYS[mode] * DAY;
}

/** "나중에"를 누르면 다시 알릴 때까지 (시안 B1: 내 서버 7일, 바로 쓰기 하루) */
export const SNOOZE_DAYS = { local: 1, remote: 7 } as const;

export const snoozeUntil = (now: number, mode: keyof typeof SNOOZE_DAYS) =>
  now + SNOOZE_DAYS[mode] * DAY;

/** 마지막 백업이 며칠 전인지 (화면 글귀용). 없으면 null */
export function daysSince(lastBackupAt: number | null, now: number): number | null {
  if (lastBackupAt === null) return null;
  return Math.max(0, Math.floor((now - lastBackupAt) / DAY));
}
