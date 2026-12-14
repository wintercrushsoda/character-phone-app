/** 폰 안 화면의 기준 크기. 썸네일은 이 크기를 그대로 줄여서 그린다. */
export const SCREEN_W = 390;
export const SCREEN_H = 844;

/** 넓은 화면(PC) 기준. 이보다 넓으면 화살표·메뉴 창이 생긴다. */
export const WIDE_FROM = 900;

export interface Layout {
  wide: boolean;
  cardW: number;
  cardH: number;
  /** 썸네일 배율 (cardW / 390) */
  scale: number;
  /** 카드 사이 간격 */
  gap: number;
  /** 첫 카드가 가운데 오도록 트랙 왼쪽에 두는 여백 */
  padLeft: number;
  /** 카드 줄이 시작하는 높이 */
  top: number;
  /** 머리 좌우 여백. 모바일은 카드 끝선에 맞춘다 */
  headerPad: number;
  radius: number;
}

/**
 * 화면 크기에 맞춰 폰 카드 크기를 정한다.
 * 기준: 모바일 390×844에서 296×641, PC 1440×900에서 320×692 (시안 값).
 */
export function computeLayout(vw: number, vh: number): Layout {
  const wide = vw >= WIDE_FROM;
  const top = wide ? 88 : 84;
  const bottom = wide ? 120 : 119;
  const side = wide ? 160 : 47;

  let cardH = Math.max(240, vh - top - bottom);
  let cardW = (cardH * SCREEN_W) / SCREEN_H;
  const maxW = vw - side * 2;
  if (cardW > maxW) {
    cardW = Math.max(160, maxW);
    cardH = (cardW * SCREEN_H) / SCREEN_W;
  }
  cardW = Math.round(cardW);
  cardH = Math.round(cardH);
  const padLeft = Math.round((vw - cardW) / 2);

  return {
    wide,
    cardW,
    cardH,
    scale: cardW / SCREEN_W,
    gap: wide ? 40 : 12,
    padLeft,
    top,
    headerPad: wide ? 40 : padLeft,
    radius: wide ? 46 : 44,
  };
}
