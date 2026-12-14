import { useSyncExternalStore } from "react";

/**
 * 뒤에서 도는 일 하나 (시안 I3·I4 진행 알약). 지금은 다른 곳 대화 가져오기 분석만 쓴다.
 * 일을 하는 화면(profiles)이 상태를 올려 두고, 알약(shell)과 배너는 여기만 본다.
 * 그래서 shell이 screens를 몰라도 된다.
 */
export interface BgJob {
  state: "run" | "done" | "stopped";
  done: number;
  total: number;
  /** 남은 시간 어림(초). 모르면 null */
  secondsLeft: number | null;
  /** 캐릭터 이름 */
  name: string;
  /** 멈춘 까닭 (stopped) */
  reason: string;
  /** 가져오기 창이 열려 있으면 알약을 숨긴다 */
  hidden: boolean;
}

let job: BgJob | null = null;
let opener: (() => void) | null = null;
const listeners = new Set<() => void>();

/** 상태를 올린다. open은 알약·배너를 누르면 부를 동작 */
export function setBgJob(next: BgJob | null, open?: () => void) {
  job = next;
  if (open) opener = open;
  if (!next) opener = null;
  for (const l of listeners) l();
}

export function useBgJob(): BgJob | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => job,
  );
}

/** 알약·배너를 눌렀을 때 */
export function openBgJob() {
  opener?.();
}
