import { useRef } from "react";
import { CHAT_TIMING } from "../timing";

/**
 * 길게 누르기. 손가락·마우스로 오래 누르거나, PC에서 오른쪽 클릭, 키보드로 Enter를 누르면 열린다.
 * 버튼에 그대로 펼쳐 붙인다: <button {...useLongPress(open)}>
 */
export function useLongPress(onLong: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const cancel = () => clearTimeout(timer.current);
  return {
    onPointerDown(e: React.PointerEvent) {
      start.current = { x: e.clientX, y: e.clientY };
      cancel();
      timer.current = setTimeout(onLong, CHAT_TIMING.longPress);
    },
    onPointerMove(e: React.PointerEvent) {
      // 스크롤하려고 움직이면 길게 누르기가 아니다
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu(e: React.MouseEvent) {
      e.preventDefault();
      cancel();
      onLong();
    },
    onClick(e: React.MouseEvent) {
      // 키보드(Enter·Space)로 누르면 detail이 0
      if (e.detail === 0) onLong();
    },
  };
}
