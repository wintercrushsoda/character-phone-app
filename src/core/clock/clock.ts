/**
 * 시계 앱 계산 (X-05): 바늘 각도, 스톱워치·타이머 시간 글자.
 * 스톱워치·타이머는 "몇 초 지났는지"를 세지 않고 시작한 시각을 적어 둔다.
 * 앱을 닫거나 폰이 잠깐 잠들어도 시간이 맞다.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** 아날로그 바늘 각도 (12시 = 0도, 시계 방향) */
export function handAngles(t: number) {
  const d = new Date(t);
  const h = d.getHours() % 12;
  const m = d.getMinutes();
  const s = d.getSeconds();
  return { hour: h * 30 + m * 0.5, minute: m * 6 + s * 0.1, second: s * 6 };
}

/** "03:07.42" (분:초.100분의1초) */
export function formatStopwatch(ms: number): string {
  const cs = Math.floor(ms / 10) % 100;
  const sec = Math.floor(ms / 1000) % 60;
  const min = Math.floor(ms / 60000);
  return `${pad(min)}:${pad(sec)}.${pad(cs)}`;
}

/** "03:00" (분:초) */
export function formatTimer(sec: number): string {
  return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
}

export interface Stopwatch {
  /** 멈춰 있을 때까지 쌓인 시간 */
  base: number;
  /** 돌아가는 중이면 시작한 시각, 멈췄으면 null */
  since: number | null;
  /** 랩, 최근 것이 앞 */
  laps: number[];
}

export const STOPWATCH_START: Stopwatch = { base: 0, since: null, laps: [] };

export const stopwatchTime = (w: Stopwatch, now: number) =>
  w.base + (w.since === null ? 0 : now - w.since);

export interface Timer {
  /** 고른 길이 (초) */
  length: number;
  /** 멈췄을 때 남은 초 */
  left: number;
  /** 돌아가는 중이면 끝나는 시각, 멈췄으면 null */
  endsAt: number | null;
}

/** 시안 X4의 빠른 고르기 (분) */
export const TIMER_CHOICES = [1, 3, 5, 10, 25] as const;

export const timerStart = (minutes: number): Timer => ({
  length: minutes * 60,
  left: minutes * 60,
  endsAt: null,
});

/** 남은 초 (올림. 0.2초 남았으면 1초로 보인다) */
export function timerLeft(t: Timer, now: number): number {
  if (t.endsAt === null) return t.left;
  return Math.max(0, Math.ceil((t.endsAt - now) / 1000));
}
