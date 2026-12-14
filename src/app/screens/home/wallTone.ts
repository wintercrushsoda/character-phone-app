import { usePhotoUrl } from "@app/photos";
import { toneOfBrightness, type WallTone, wallToneOf } from "@core/phoneSettings";
import type { WallLook } from "@core/wallpaper";
import { useEffect, useState } from "react";

/**
 * 홈 배경이 밝은지 어두운지 (시안 A1). 아이콘 바탕·선 색, 앱 이름 색이 이걸 따른다.
 * 기본 배경은 색으로 바로 알고, 내 사진은 작은 사진을 12×12로 줄여 평균 밝기를 잰다(밝기 계산은 brightness와 같은 식).
 * 사진을 읽는 동안은 어두운 쪽(지금까지의 모습)으로 둔다.
 */
export function useWallTone(look: WallLook): WallTone {
  const photo = look.photo;
  const url = usePhotoUrl(photo?.phoneId ?? "", photo?.id ?? null, "thumb");
  const [measured, setMeasured] = useState<{ url: string; tone: WallTone } | null>(null);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const y = averageBrightness(img);
      setMeasured({ url, tone: y === null ? "dark" : toneOfBrightness(y) });
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);

  if (look.kind !== "photo") return wallToneOf(look.kind, look.colors);
  return measured && measured.url === url ? measured.tone : "dark";
}

function averageBrightness(img: HTMLImageElement): number | null {
  const n = 12;
  const canvas = document.createElement("canvas");
  canvas.width = n;
  canvas.height = n;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(img, 0, 0, n, n);
    const px = ctx.getImageData(0, 0, n, n).data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4)
      sum += ((px[i] ?? 0) * 299 + (px[i + 1] ?? 0) * 587 + (px[i + 2] ?? 0) * 114) / 1000;
    return sum / (n * n);
  } catch {
    return null;
  }
}
