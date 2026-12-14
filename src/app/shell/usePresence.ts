import { useEffect, useRef, useState } from "react";

/**
 * 닫히는 화면·창을 움직임이 끝날 때까지 남겨 둔다.
 * value가 null이 되면 ms 동안 마지막 값을 그대로 돌려주며 leaving = true.
 * 그 뒤에 shown도 null이 된다. 움직임 줄이기면 180ms만 기다린다.
 *
 * 쓰는 법: const [shown, leaving] = usePresence(sheet, 260);
 *          {shown && <div className="mo-sheet" data-leaving={leaving || undefined}>…}
 */
export function usePresence<T>(value: T | null | undefined, ms: number): [T | null, boolean] {
  const [shown, setShown] = useState<T | null>(value ?? null);
  const last = useRef<T | null>(value ?? null);
  if (value != null) last.current = value;
  const leaving = value == null && shown != null;

  useEffect(() => {
    if (value != null) {
      setShown(value);
      return;
    }
    if (shown == null) return;
    const t = window.setTimeout(() => setShown(null), reduced() ? 180 : ms);
    return () => window.clearTimeout(t);
  }, [value, shown, ms]);

  return [value ?? (leaving ? last.current : null), leaving];
}

export const reduced = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
