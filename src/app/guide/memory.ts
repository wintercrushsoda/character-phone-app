import { FRESH_GUIDE, type GuideState, parseGuide, startGuide, tookPair } from "@core/guide";
import { useSyncExternalStore } from "react";

/**
 * 길잡이를 어디까지 했는지 이 기기에 기억한다 (시안 W1·W2).
 * 알림·홈 화면 설치는 기기마다 다르니 기기마다 따로 둔다.
 */
const KEY = "cp:guide:v1";

const quick = import.meta.env.MODE === "quick";

/**
 * ① 바로 쓰기는 처음 열 때 길잡이를 시작한다. 데이터 칸이 생기기 전(앱이 막 뜬 때)에 본다.
 * 예전부터 쓰던 브라우저는 데이터가 있으니 길잡이를 띄우지 않는다.
 */
const firstRunQuick = (() => {
  if (!quick) return false;
  try {
    return localStorage.getItem("cp:common:version") === null && localStorage.getItem(KEY) === null;
  } catch {
    return false;
  }
})();

const listeners = new Set<() => void>();
let cached: GuideState | null = null;

export function readGuide(): GuideState {
  if (cached) return cached;
  try {
    cached = parseGuide(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    cached = FRESH_GUIDE;
  }
  if (firstRunQuick && cached.status === "never") {
    // 처음 읽을 때라 알릴 곳이 없다. 저장만 한다
    cached = startGuide();
    save(cached);
  }
  return cached;
}

function save(s: GuideState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // 저장이 막힌 브라우저에서는 이번 실행 동안만 기억한다
  }
}

function write(s: GuideState) {
  cached = s;
  save(s);
  for (const fn of listeners) fn();
}

/** 길잡이 값을 바꾼다 */
export function updateGuide(fn: (s: GuideState) => GuideState) {
  write(fn(readGuide()));
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useGuide(): GuideState {
  return useSyncExternalStore(subscribe, readGuide);
}

const AUTO_KEY = "cp.guideAuto";

/**
 * 바로 쓰기를 처음 열었으면 한 번만 true (폰 관리 대신 길잡이를 띄운다).
 * 새로 고침하면 길잡이 상태(open)를 보고 다시 띄우지 않고 폰 관리에 알약을 둔다.
 */
export function takeAutoOpen(): boolean {
  if (!firstRunQuick) return false;
  try {
    if (sessionStorage.getItem(AUTO_KEY)) return false;
    sessionStorage.setItem(AUTO_KEY, "1");
  } catch {
    // 막힌 브라우저
  }
  return readGuide().status === "open";
}

const RETURN_KEY = "cp.guideReturn";

/** ② "직접 고르고 쓰기": 새 페어 화면에서 만든 뒤 길잡이로 돌아오게 표시해 둔다 */
export function returnToGuideAfterPair() {
  try {
    sessionStorage.setItem(RETURN_KEY, "1");
  } catch {
    // 막힌 브라우저면 돌아오지 않는다 (폰 관리 알약으로 이어서 한다)
  }
}

/** 길잡이가 "직접 고르고 쓰기"로 새 페어를 기다리는 중인지 (새 페어 화면이 캐릭터 고르기를 바로 연다) */
export function guideWaitsPair(): boolean {
  try {
    return sessionStorage.getItem(RETURN_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * 새 페어를 만든 화면이 부른다. 길잡이가 기다리던 페어면 기억하고 true (부른 쪽이 길잡이로 돌아간다).
 */
export function guideTookPair(pairId: string): boolean {
  let waiting = false;
  try {
    waiting = sessionStorage.getItem(RETURN_KEY) === "1";
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    return false;
  }
  if (!waiting) return false;
  updateGuide((s) => tookPair(s, { pairId, how: "manual", storyLines: 0 }));
  return true;
}
