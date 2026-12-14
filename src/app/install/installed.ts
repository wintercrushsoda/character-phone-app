import { detectPlatform, type PlatformInfo } from "@core/install";
import { useSyncExternalStore } from "react";
import { currentManifest } from "./head";

/**
 * 설치했는지 기억하기와 안드로이드 설치 창 (S-01·S-02).
 * 브라우저는 "이 앱이 설치돼 있는지"를 알려 주지 않는다. 그래서 이 기기에서 설치하거나
 * 설치한 앱으로 연 적이 있으면 적어 둔다. 아이폰은 홈 화면 앱의 저장 칸이 Safari와 따로라
 * Safari에서는 설치 전으로 보일 수 있다.
 */

const KEY = "cp.install.done";
/** 폰 관리 앱은 이 이름으로 적는다 */
export const MANAGER_KEY = "@manager";

const listeners = new Set<() => void>();
const notify = () => {
  for (const fn of listeners) fn();
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

function readDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
let done = readDone();

export function markInstalled(key: string) {
  if (done.includes(key)) return;
  done = [...done, key];
  try {
    localStorage.setItem(KEY, JSON.stringify(done));
  } catch {
    // 저장이 막혀 있으면 이번만 기억한다
  }
  notify();
}

export function useInstalled(key: string): boolean {
  return useSyncExternalStore(subscribe, () => done.includes(key));
}

/** 설치했다고 적어 둔 것 전부 (폰 번호, 폰 관리 앱은 MANAGER_KEY) */
export function useInstalledList(): string[] {
  return useSyncExternalStore(subscribe, () => done);
}

/** 홈 화면에 설치한 앱으로 열었는지 */
export function isStandalone(): boolean {
  return (
    (navigator as { standalone?: boolean }).standalone === true ||
    matchMedia?.("(display-mode: standalone)").matches === true
  );
}

export function platformInfo(): PlatformInfo {
  return detectPlatform(
    navigator.userAgent,
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1,
  );
}

// ── 안드로이드 설치 창 ──

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** 브라우저가 준 설치 창과, 그때 머리에 있던 매니페스트 (다른 폰의 설치 창을 쓰지 않게) */
let held: { event: InstallPromptEvent; manifest: string | null } | null = null;
/** 설치 창을 띄워 "설치"를 누른 뒤 실제로 깔리기까지 */
let installing: string | null = null;

/** 화면을 그리기 전에 한 번 (main.tsx) */
export function watchInstall(keyOfPage: () => string | null) {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    held = { event: e as InstallPromptEvent, manifest: currentManifest() };
    notify();
  });
  window.addEventListener("appinstalled", () => {
    const key = installing ?? keyOfPage();
    installing = null;
    held = null;
    if (key) markInstalled(key);
    else notify();
  });
}

export type PromptState = "ready" | "installing" | "none";

/** 지금 이 매니페스트로 설치 창을 띄울 수 있는지 */
export function usePromptState(key: string, manifest: string | null): PromptState {
  return useSyncExternalStore(subscribe, () =>
    installing === key ? "installing" : held && held.manifest === manifest ? "ready" : "none",
  );
}

/** 설치 창 띄우기. 눌렀으면 true */
export async function promptInstall(key: string): Promise<boolean> {
  const h = held;
  if (!h) return false;
  held = null;
  await h.event.prompt();
  const { outcome } = await h.event.userChoice;
  if (outcome === "accepted") {
    installing = key;
    // appinstalled가 오지 않는 브라우저도 있어 잠시 뒤 설치됨으로 본다
    setTimeout(() => {
      if (installing !== key) return;
      installing = null;
      markInstalled(key);
    }, 8000);
  }
  notify();
  return outcome === "accepted";
}
