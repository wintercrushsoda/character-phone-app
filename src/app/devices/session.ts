import type { SessionView } from "@core/devices";
import { useEffect, useSyncExternalStore } from "react";
import { getSession } from "./api";

/**
 * 이 기기가 내 서버에 등록됐는지 (② 내 서버만). 앱 전체가 같이 본다.
 * - undefined: 아직 묻는 중
 * - null: 서버에 닿지 못함
 */
let current: SessionView | null | undefined;
let asking: Promise<void> | null = null;
const listeners = new Set<() => void>();

const notify = () => {
  for (const fn of listeners) fn();
};

/** 서버에 다시 묻는다 (등록·연결 직후, 기기에서 빠졌을 때) */
export function refreshSession(): Promise<void> {
  asking ??= getSession()
    .then((res) => {
      current = res.ok
        ? {
            device: res.device,
            deviceCount: res.deviceCount,
            passwordSet: res.passwordSet,
            setupOpenUntil: res.setupOpenUntil ?? null,
          }
        : null;
      notify();
    })
    .finally(() => {
      asking = null;
    });
  return asking;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export function useSession(): SessionView | null | undefined {
  const s = useSyncExternalStore(subscribe, () => current);
  useEffect(() => {
    if (current === undefined) void refreshSession();
  }, []);
  return s;
}

export function getCurrentSession(): SessionView | null | undefined {
  return current;
}

/** 등록 여부가 바뀔 때마다 부른다 (동기화가 기기에서 빠졌다가 다시 등록되면 이어 간다) */
export function onSessionChange(fn: (s: SessionView | null | undefined) => void): () => void {
  const listener = () => fn(current);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 이 기기가 등록될 때까지 기다린다. 서버에 닿지 못하면(null) 바로 끝난다.
 * 데이터 불러오기는 등록된 뒤에 해야 서버에서 받아 올 수 있다.
 */
export function whenRegistered(): Promise<"registered" | "offline"> {
  return new Promise((resolve) => {
    const check = () => {
      if (current === null) {
        stop();
        resolve("offline");
      } else if (current?.device) {
        stop();
        resolve("registered");
      }
    };
    const stop = onSessionChange(check);
    if (current === undefined) void refreshSession();
    check();
  });
}

/** 서버가 "등록 안 된 기기"라고 하면 부른다. 화면이 설치 비밀번호로 돌아간다 */
export function signedOut(): void {
  void refreshSession();
}
