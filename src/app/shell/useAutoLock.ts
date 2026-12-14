import { useEffect, useRef } from "react";
import { type AutoLockClock, shouldAutoLock } from "./autoLock";

const TOUCH_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

/**
 * 잠금이 풀려 있는 동안(active) 자동 잠금 시간을 잰다. 때가 되면 lock()을 부른다.
 * idleMs: 안 만진 채 이만큼 지나면 잠근다. null이면 안 함 (다른 앱에 다녀온 1분은 그대로).
 * 1초마다 확인하는 대신, 만질 때마다 시각만 적고 30초마다 한 번 본다.
 */
export function useAutoLock(active: boolean, lock: () => void, idleMs: number | null) {
  const lockRef = useRef(lock);
  lockRef.current = lock;
  /** 설정을 바꿔도 잰 시간은 이어서 쓴다 */
  const idleRef = useRef(idleMs);
  idleRef.current = idleMs;

  useEffect(() => {
    if (!active) return;
    const clock: AutoLockClock = { lastActive: Date.now(), hiddenAt: null };
    const check = () => {
      if (shouldAutoLock(clock, Date.now(), idleRef.current)) lockRef.current();
    };
    const touched = () => {
      clock.lastActive = Date.now();
    };
    const visibility = () => {
      if (document.hidden) {
        clock.hiddenAt = Date.now();
      } else {
        check();
        clock.hiddenAt = null;
        clock.lastActive = Date.now();
      }
    };
    for (const e of TOUCH_EVENTS) window.addEventListener(e, touched, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    const timer = window.setInterval(check, 30_000);
    return () => {
      for (const e of TOUCH_EVENTS) window.removeEventListener(e, touched);
      document.removeEventListener("visibilitychange", visibility);
      window.clearInterval(timer);
    };
  }, [active]);
}
