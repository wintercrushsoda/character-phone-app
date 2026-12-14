import { type AiSettings, parseAiSettings } from "@core/ai";
import { useSyncExternalStore } from "react";
import { shareFirstTalkSettings } from "./firstTalk";

/**
 * 이 기기에만 저장한다 (결정 0012). ② 내 서버에서는 먼저 톡용으로 회사·모델·생각 깊이만 서버에 알린다 (키 빼고, 결정 0029)
 */
const KEY = "cp.ai.v1";

let current: AiSettings = parseAiSettings(read());
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function notify() {
  for (const fn of listeners) fn();
}

/** 다른 탭에서 바꾼 설정도 따라간다 */
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    current = parseAiSettings(e.newValue);
    notify();
  });
}

/** AI 설정 저장통. 화면은 useAiSettings()로 읽고 updateAiSettings()로 바꾼다 */
export function getAiSettings(): AiSettings {
  return current;
}

export function updateAiSettings(change: (s: AiSettings) => AiSettings) {
  current = change(current);
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // 저장 공간이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 실행 동안만 기억한다
  }
  notify();
  void shareFirstTalkSettings();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useAiSettings(): AiSettings {
  return useSyncExternalStore(subscribe, getAiSettings);
}
