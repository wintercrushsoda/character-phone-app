import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";

/** 이만큼 위로 밀면 (또는 빠르게 튕기면) 넘어간다 */
const SWIPE_PX = 40;
const FLICK_V = 0.4;
/** 막대가 손을 따라 올라가는 최대 거리 */
const LIFT_MAX = 24;

/**
 * 홈 바를 위로 밀기 (시안 R1). 누르기(click)와 구분해서, 밀었으면 뒤따르는 click을 한 번 버린다.
 * 막대는 손을 따라 조금(최대 24px) 올라간다.
 */
export function useHomebarSwipe(onSwipe: () => void) {
  const s = useRef({ id: -1, y: 0, lastY: 0, t: 0, vy: 0, swiped: false });
  const [lift, setLift] = useState(0);

  const end = (e: PointerEvent) => {
    const g = s.current;
    if (g.id !== e.pointerId) return;
    g.id = -1;
    setLift(0);
    const dy = e.clientY - g.y;
    if (dy < -SWIPE_PX || (g.vy < -FLICK_V && dy < -12)) {
      g.swiped = true;
      onSwipe();
    }
  };

  return {
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        s.current = {
          id: e.pointerId,
          y: e.clientY,
          lastY: e.clientY,
          t: performance.now(),
          vy: 0,
          swiped: false,
        };
      },
      onPointerMove: (e: PointerEvent) => {
        const g = s.current;
        if (g.id !== e.pointerId) return;
        const now = performance.now();
        g.vy = (e.clientY - g.lastY) / Math.max(now - g.t, 1);
        g.lastY = e.clientY;
        g.t = now;
        const dy = e.clientY - g.y;
        if (dy < -6 && !e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.setPointerCapture(e.pointerId);
        setLift(Math.max(-LIFT_MAX, Math.min(0, dy * 0.5)));
      },
      onPointerUp: end,
      onPointerCancel: (e: PointerEvent) => {
        if (s.current.id !== e.pointerId) return;
        s.current.id = -1;
        setLift(0);
      },
    },
    style: { "--lift": `${lift}px` } as CSSProperties,
    /** 방금 밀었으면 true를 돌려주고 지운다 (뒤따르는 click을 무시할 때) */
    consumeSwipe() {
      const was = s.current.swiped;
      s.current.swiped = false;
      return was;
    },
  };
}

const HINT_KEY = "cp:ui:exit-hint";
const HINT_TIMES = 3;

const touchDevice = () =>
  typeof matchMedia === "function" && !matchMedia("(hover: hover) and (pointer: fine)").matches;

/**
 * "↑ 위로 밀면 폰 목록" 안내를 보일지. 터치 기기에서 홈 화면이 처음 보인 세 번만 (시안 R1).
 * 폰에 들어올 때마다 한 번으로 센다.
 */
export function useExitHint(atHome: boolean): boolean {
  const [on] = useState(() => {
    if (!touchDevice()) return false;
    return Number(localStorage.getItem(HINT_KEY) ?? 0) < HINT_TIMES;
  });
  const counted = useRef(false);
  useEffect(() => {
    if (!on || !atHome || counted.current) return;
    counted.current = true;
    localStorage.setItem(HINT_KEY, String(Number(localStorage.getItem(HINT_KEY) ?? 0) + 1));
  }, [on, atHome]);
  return on && atHome;
}
