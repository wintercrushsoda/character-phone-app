/**
 * 자동 잠금 (P-03). 진짜 폰처럼 한동안 안 만지거나, 다른 앱으로 갔다가
 * 한참 뒤에 돌아오면 잠금화면으로 돌아간다. 안 만지는 시간은 폰 설정에서 고른다 (시안 L1).
 */

/** 화면을 보고 있는데 아무것도 안 만진 채 이만큼 지나면 잠근다 (폰 설정의 처음 값) */
export const IDLE_LOCK_MS = 5 * 60_000;
/** 다른 앱·탭으로 갔다가 이만큼 지나서 돌아오면 잠근다 */
export const AWAY_LOCK_MS = 60_000;

export interface AutoLockClock {
  /** 마지막으로 만진 시각 */
  lastActive: number;
  /** 화면을 떠난 시각. 보고 있으면 null */
  hiddenAt: number | null;
}

/**
 * 지금 잠가야 하는지. 계산만 하고 아무것도 바꾸지 않는다.
 * idleMs가 null이면(자동 잠금 "안 함") 안 만져도 잠그지 않는다. 다른 앱에 다녀온 1분은 그대로.
 */
export function shouldAutoLock(
  clock: AutoLockClock,
  now: number,
  idleMs: number | null = IDLE_LOCK_MS,
): boolean {
  if (clock.hiddenAt !== null) return now - clock.hiddenAt >= AWAY_LOCK_MS;
  return idleMs !== null && now - clock.lastActive >= idleMs;
}
