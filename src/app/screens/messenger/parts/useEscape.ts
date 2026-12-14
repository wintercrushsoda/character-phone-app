import { useBackLayer } from "@app/state";
import { useEffect, useRef } from "react";

/** 떠 있는 창: Esc로 닫고, 열리면 첫 버튼에 초점을 둔다 */
export function useOverlay<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // 브라우저·기기 뒤로 가기로도 닫힌다
  useBackLayer(true, () => close.current());
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return ref;
}
