/** 양 끝에서는 고무줄처럼 조금만 끌리고 멈춘다 (최대 48px) */
export function rubber(x: number): number {
  const a = Math.abs(x);
  return Math.sign(x) * (1 - 1 / ((a * 0.5) / 48 + 1)) * 48;
}

/** 끄는 중 카드가 움직일 거리. 손보다 덜 따라와서(0.6배) 끈적하게 붙잡히는 느낌 */
export function dragOffset(rx: number, index: number, last: number): number {
  const atEdge = (index === 0 && rx > 0) || (index === last && rx < 0);
  return atEdge ? rubber(rx) : rx * 0.6;
}

/** 손을 뗐을 때 갈 카드. 50px 넘게 끌었거나 빠르게 튕기면 한 장 넘어간다. */
export function releaseIndex(index: number, dx: number, vx: number, last: number): number {
  const flick = Math.abs(vx) > 0.6 && Math.abs(dx) > 12;
  const next = Math.abs(dx) > 50 || flick ? index + (dx < 0 ? 1 : -1) : index;
  return Math.max(0, Math.min(last, next));
}

/** 키보드로 갈 카드. 상관없는 키면 null */
export function keyIndex(key: string, index: number, last: number): number | null {
  const to =
    key === "ArrowRight"
      ? index + 1
      : key === "ArrowLeft"
        ? index - 1
        : key === "Home"
          ? 0
          : key === "End"
            ? last
            : null;
  return to === null ? null : Math.max(0, Math.min(last, to));
}
