import { SERVER_MODE } from "@app/ai";
import { navigate, openChatNext, phoneHref } from "@app/state";
import { useEffect, useSyncExternalStore } from "react";

/**
 * 먼저 톡 알림의 상태 (I-06, 시안 F1·F2).
 * quick 바로 쓰기라 못 받음 · ios 아이폰은 홈 화면에 두어야 받음 · unsupported 이 브라우저는 못 받음
 * · granted 켜짐 · denied 막힘 · default 아직 안 물어봄
 */
export type PushState = "quick" | "ios" | "unsupported" | "granted" | "denied" | "default";

function isIosBrowser(): boolean {
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    (navigator as { standalone?: boolean }).standalone === true ||
    matchMedia("(display-mode: standalone)").matches;
  return ios && !standalone;
}

function readState(): PushState {
  if (!SERVER_MODE) return "quick";
  if (typeof window === "undefined") return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window))
    return isIosBrowser() ? "ios" : "unsupported";
  if (isIosBrowser()) return "ios";
  return Notification.permission;
}

let state: PushState = readState();
const listeners = new Set<() => void>();
function refresh() {
  const next = readState();
  if (next === state) return;
  state = next;
  for (const fn of listeners) fn();
}

/** 알림 상태. 다른 곳(브라우저 설정)에서 바꾸고 돌아와도 따라간다 */
export function usePushState(): PushState {
  useEffect(() => {
    const on = () => refresh();
    window.addEventListener("focus", on);
    document.addEventListener("visibilitychange", on);
    return () => {
      window.removeEventListener("focus", on);
      document.removeEventListener("visibilitychange", on);
    };
  }, []);
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

const b64uToBytes = (t: string) => {
  const b = atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};

/** 서비스 워커를 올리고 이 기기를 서버에 구독으로 알린다 */
async function subscribe(): Promise<boolean> {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const res = await fetch("/api/push/key");
  if (!res.ok) return false;
  const { key } = (await res.json()) as { key: string };
  let sub = await reg.pushManager.getSubscription();
  // 서버 열쇠가 바뀌었으면(서버를 새로 만듦) 다시 구독한다
  const same =
    sub?.options.applicationServerKey &&
    new Uint8Array(sub.options.applicationServerKey).join() === b64uToBytes(key).join();
  if (sub && !same) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: b64uToBytes(key),
  });
  const put = await fetch("/api/push/subscription", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  return put.ok;
}

/**
 * "알림 받기": 브라우저가 묻는 창을 띄우고, 허용하면 구독한다.
 * 결과 상태를 돌려준다 (막으면 denied → "푸는 방법" 안내).
 */
export async function enablePush(): Promise<PushState> {
  if (state !== "default" && state !== "granted") return state;
  try {
    const answer = await Notification.requestPermission();
    refresh();
    if (answer === "granted") await subscribe();
  } catch {
    // 구독에 실패해도 상태는 그대로 보여 준다
  }
  refresh();
  return state;
}

/** 이미 허용한 기기는 열 때마다 구독을 새로 맞춘다 (서버를 새로 만들었거나 구독이 바뀐 경우) */
export function keepPushFresh() {
  if (readState() === "granted") void subscribe().catch(() => {});
}

/** 한 번 닫은 권하기 카드는 다시 띄우지 않는다 (이 기기에만) */
const CLOSED_KEY = (where: "pair" | "chat") => `cp.push.closed.${where}`;
export function askClosed(where: "pair" | "chat"): boolean {
  try {
    return localStorage.getItem(CLOSED_KEY(where)) === "1";
  } catch {
    return false;
  }
}
export function closeAsk(where: "pair" | "chat") {
  try {
    localStorage.setItem(CLOSED_KEY(where), "1");
  } catch {
    // 저장이 막혀 있으면 이번만 닫는다
  }
}

/**
 * 알림을 누르고 들어온 주소(`/p/<폰>/?chat=<페어>`)면 그 대화방을 열게 적어 두고 주소를 정리한다.
 * 화면을 그리기 전에 한 번 부른다.
 */
export function takeChatLink() {
  const url = new URL(location.href);
  const pairId = url.searchParams.get("chat");
  const m = /^\/p\/([^/]+)\/?$/.exec(url.pathname);
  if (!pairId || !m?.[1]) return;
  openChatNext(m[1], pairId);
  navigate(phoneHref(m[1]), { replace: true });
}
