import { computeLayout } from "./layout";

/**
 * 폰 목록 ↔ 폰 안 화면을 오갈 때 이어지는 움직임 (시안 R1·R2).
 * 카드를 누르면 폰 화면이 가운데 카드 자리에서 커지고, 나올 때는 그 자리로 줄어든다.
 * 두 화면이 서로를 모르게, 주고받는 것은 여기 있는 표시와 카드 자리뿐이다.
 */

/** 표시를 남긴 때. 화면이 바뀌는 바로 그 순간에만 쓰이도록 잠깐(0.8초)만 유효하다 */
let enteredAt = -1;
const fresh = (at: number) => at >= 0 && performance.now() - at < 800;

/** 목록에서 카드를 눌러 폰으로 들어간다 (폰 화면이 카드 자리에서 커진다) */
export function markPhoneEnter() {
  enteredAt = performance.now();
}

/** 방금 목록에서 들어왔는지 */
export function takePhoneEnter(): boolean {
  return fresh(enteredAt);
}

/** 지금 창 크기에서 폰 목록 가운데 카드가 놓이는 자리 */
export function phoneCardRect(vw: number, vh: number) {
  const L = computeLayout(vw, vh);
  return {
    left: (vw - L.cardW) / 2,
    top: L.top,
    width: L.cardW,
    height: L.cardH,
    radius: L.radius,
  };
}
