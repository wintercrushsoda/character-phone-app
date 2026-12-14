import type { Size } from "./size";

/**
 * 프로필 사진 맞추기 (시안 H4). 둥근 네모 칸에 사진을 끌어 옮기고 100~300%로 키운다.
 * 값은 칸 크기와 상관없이 쓰려고 칸 한 변을 1로 놓고 적는다.
 * - zoom 1 = 사진 짧은 쪽이 칸에 꼭 맞음
 * - x, y = 칸 가운데에서 사진 가운데가 떨어진 거리 (칸 한 변 = 1)
 */
export interface Crop {
  x: number;
  y: number;
  zoom: number;
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
export const CENTER: Crop = { x: 0, y: 0, zoom: 1 };

/** 칸이 비지 않게: 사진 가장자리가 칸 안으로 들어오지 않도록 옮김을 막는다 */
export function clampCrop(size: Size, crop: Crop): Crop {
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, crop.zoom));
  const m = Math.min(size.width, size.height) || 1;
  const mx = Math.max(0, ((size.width / m) * zoom - 1) / 2);
  const my = Math.max(0, ((size.height / m) * zoom - 1) / 2);
  return {
    x: Math.max(-mx, Math.min(mx, crop.x)),
    y: Math.max(-my, Math.min(my, crop.y)),
    zoom,
  };
}

/** 칸에 보이는 부분을 사진 안의 네모로 (사진 픽셀). 정사각형으로 잘라 그릴 때 쓴다 */
export function cropSource(size: Size, crop: Crop): { sx: number; sy: number; side: number } {
  const c = clampCrop(size, crop);
  const m = Math.min(size.width, size.height);
  const side = m / c.zoom;
  return {
    sx: size.width / 2 + (-0.5 - c.x) * side,
    sy: size.height / 2 + (-0.5 - c.y) * side,
    side,
  };
}
