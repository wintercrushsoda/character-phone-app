import { entryScriptOf } from "@core/diag";
import { useSyncExternalStore } from "react";

/**
 * 새 버전 알림 (D-08). 내 서버에 새로 배포된 화면이 있는지 본다.
 * 지금 화면의 시작 스크립트 주소와 서버의 첫 화면(/)에 적힌 주소를 비교한다.
 * 서비스 워커는 화면 주소를 늘 서버에 먼저 물어서(결정 0033) 새로 고치면 바로 새 버전이 열린다.
 * ① 바로 쓰기(한 파일)와 개발 화면은 /assets/ 주소가 없어서 확인하지 않는다.
 */

/** 너무 자주 묻지 않는다 */
const GAP = 30 * 60_000;
/** 시작하고 조금 뒤에 처음 확인 (첫 화면 그리기를 방해하지 않게) */
const FIRST = 10_000;

const mine = (): string | null =>
  typeof document === "undefined" ? null : entryScriptOf(document.documentElement.outerHTML);

let fresh = false;
let lastCheck = 0;
const listeners = new Set<() => void>();

/** 서버에 한 번 묻는다. 새 버전이 있으면 true. 인터넷이 끊겼으면 지금 상태 그대로 */
export async function checkForUpdate(): Promise<boolean> {
  const now = mine();
  if (!now) return false;
  lastCheck = Date.now();
  try {
    const res = await fetch("/", { cache: "no-store", headers: { accept: "text/html" } });
    if (!res.ok) return fresh;
    const there = entryScriptOf(await res.text());
    const next = there !== null && there !== now;
    if (next !== fresh) {
      fresh = next;
      for (const fn of listeners) fn();
    }
  } catch {
    // 끊겼을 때는 모른다. 다음에 다시 묻는다
  }
  return fresh;
}

/** 시작할 때 한 번 부른다. 처음 한 번 + 화면으로 돌아올 때마다(30분 간격) 확인 */
export function watchUpdates() {
  if (!mine()) return;
  setTimeout(() => void checkForUpdate(), FIRST);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - lastCheck > GAP)
      void checkForUpdate();
  });
  setInterval(() => {
    if (document.visibilityState === "visible") void checkForUpdate();
  }, GAP);
}

/** 새 버전이 있는지 (메뉴 빨간 점 · 설정의 버전 줄) */
export function useUpdateReady(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => fresh,
  );
}

/** 새 버전으로 다시 연다 */
export function applyUpdate() {
  location.reload();
}
