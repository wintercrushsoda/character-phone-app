/**
 * 사진 크기 규칙 (결정 0018). 폰에서 줄일 때 쓰는 계산만 있다.
 * 실제로 줄이는 일(캔버스에 다시 그리기)은 브라우저 기능이라 app 쪽이 맡는다.
 */

/** 저장하는 사진의 긴 쪽. 배경화면으로 써도 화질이 깨지지 않게 (고해상도 폰 화면 긴 쪽 약 2500px) */
export const PHOTO_MAX_SIDE = 2560;
/** 격자·목록·아이콘용 작은 그림의 긴 쪽 */
export const THUMB_MAX_SIDE = 320;
/** AI에게 보낼 때 긴 쪽 (클수록 요금이 는다) */
export const AI_MAX_SIDE = 1024;
/** 한 장 최대 크기. 서버 저장 한 칸 한도(2MB)에 맞춘다 */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
/** JPEG 품질. 처음 값과, 너무 크면 낮춰 가며 다시 줄일 값 */
export const JPEG_QUALITIES = [0.9, 0.8, 0.7] as const;

export interface Size {
  width: number;
  height: number;
}

/** 비율을 지키며 긴 쪽이 maxSide 안에 들게. 이미 작으면 그대로 (키우지 않는다) */
export function fitInside(size: Size, maxSide: number): Size {
  const long = Math.max(size.width, size.height);
  if (long <= maxSide || long === 0) return { width: size.width, height: size.height };
  const k = maxSide / long;
  return {
    width: Math.max(1, Math.round(size.width * k)),
    height: Math.max(1, Math.round(size.height * k)),
  };
}

/** 사진 주인. 저장 칸 이름 앞에 붙는다 (결정 0006) */
export type PhotoOwner =
  | { kind: "common" }
  | { kind: "phone"; phoneId: string }
  | { kind: "pair"; pairId: string };

/** 사진 저장 칸 이름 */
export function photoKey(owner: PhotoOwner, photoId: string): string {
  if (owner.kind === "common") return `common:photo:${photoId}`;
  if (owner.kind === "phone") return `phone:${owner.phoneId}:photo:${photoId}`;
  return `pair:${owner.pairId}:photo:${photoId}`;
}
