import {
  type Crop,
  cropSource,
  fitInside,
  JPEG_QUALITIES,
  PHOTO_MAX_BYTES,
  PHOTO_MAX_SIDE,
  THUMB_MAX_SIDE,
} from "@core/photos";

/**
 * 고른 사진 파일을 줄인다 (결정 초안 1번). 폰(브라우저)이 캔버스에 다시 그려 JPEG로 만든다.
 * 원본은 긴 쪽 2560px · 품질 0.9, 2MB가 넘으면 0.8, 0.7로 낮춘다. 작은 그림은 320px.
 */
export interface Shrunk {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
}

export async function shrinkPhoto(file: Blob): Promise<Shrunk> {
  // 휴대폰 사진의 돌림 정보(EXIF)를 따라 바로 세운다
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = fitInside({ width: bitmap.width, height: bitmap.height }, PHOTO_MAX_SIDE);
    let full: Blob | null = null;
    for (const q of JPEG_QUALITIES) {
      full = await draw(bitmap, size.width, size.height, q);
      if (full.size <= PHOTO_MAX_BYTES) break;
    }
    const t = fitInside(size, THUMB_MAX_SIDE);
    const thumb = await draw(bitmap, t.width, t.height, 0.8);
    return { full: full as Blob, thumb, width: size.width, height: size.height };
  } finally {
    bitmap.close();
  }
}

/** 긴 쪽 maxSide로 줄인 JPEG (AI에게 보낼 때) */
export async function shrinkTo(file: Blob, maxSide: number, quality = 0.85): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const s = fitInside({ width: bitmap.width, height: bitmap.height }, maxSide);
    return await draw(bitmap, s.width, s.height, quality);
  } finally {
    bitmap.close();
  }
}

function draw(bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("canvas"));
  // JPEG는 투명이 없어서, 투명한 PNG는 검은 바탕이 되지 않게 흰 바탕을 깐다
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", quality),
  );
}

/** 맞춘 대로 정사각형으로 잘라 그린다 (프로필 사진, 앱 아이콘) */
export async function cropSquare(file: Blob, crop: Crop, side: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const src = cropSource({ width: bitmap.width, height: bitmap.height }, crop);
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, src.sx, src.sy, src.side, src.side, 0, 0, side, side);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/jpeg", 0.88),
    );
  } finally {
    bitmap.close();
  }
}
