import { imageCandidates, readKthemeCss, toHex } from "@core/themes";
import type { ImportedChatTheme } from "@core/types";
import { listZip, type ZipEntry } from "./zip";

/** 불러온 테마의 말풍선 둥글기 (그림에서 알 수 없어서 기본값) */
const IMPORTED_RADIUS = 18;

/** 그림 가운데쯤의 평균 색 (투명한 곳은 뺀다). 말풍선 그림은 가운데가 몸통이다 */
async function middleColor(bytes: Uint8Array, whole = false): Promise<string | null> {
  const bmp = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>])).catch(
    () => null,
  );
  if (!bmp) return null;
  const w = Math.min(bmp.width, 64);
  const h = Math.min(bmp.height, 64);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  // 말풍선은 가운데 40%만, 바탕 그림은 전체
  const x0 = whole ? 0 : Math.floor(w * 0.3);
  const y0 = whole ? 0 : Math.floor(h * 0.3);
  const x1 = whole ? w : Math.ceil(w * 0.7);
  const y1 = whole ? h : Math.ceil(h * 0.7);
  const px = ctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if ((px[i + 3] ?? 0) < 200) continue;
    r += px[i] ?? 0;
    g += px[i + 1] ?? 0;
    b += px[i + 2] ?? 0;
    n++;
  }
  return n ? toHex(r / n, g / n, b / n) : null;
}

/**
 * 카카오톡 테마 파일에서 대화방 바탕 색과 말풍선 색을 가져와 채팅방 테마로 만든다 (T-04).
 * 그림·글자 색·글꼴은 가져오지 않는다. 읽을 수 없는 파일이면 null.
 */
export async function importKtheme(
  file: Blob,
  fileName: string,
): Promise<ImportedChatTheme | null> {
  let entries: ZipEntry[];
  try {
    entries = listZip(await file.arrayBuffer());
  } catch {
    return null;
  }
  const cssEntry = entries.find((e) => /(^|\/)KakaoTalkTheme\.css$/i.test(e.name));
  if (!cssEntry) return null;
  const dir = cssEntry.name.slice(0, cssEntry.name.lastIndexOf("/") + 1);
  const css = readKthemeCss(new TextDecoder().decode(await cssEntry.read()));
  const image = async (file: string | null, whole = false) => {
    if (!file) return null;
    for (const name of imageCandidates(file)) {
      const e = entries.find((x) => x.name.toLowerCase() === (dir + name).toLowerCase());
      if (e) return middleColor(await e.read(), whole).catch(() => null);
    }
    return null;
  };
  const [bg, me, other] = await Promise.all([
    css.bg ? Promise.resolve(css.bg) : image(css.bgImage, true),
    image(css.meImage),
    image(css.otherImage),
  ]);
  if (!bg && !me && !other) return null;
  return {
    id: `k${Date.now().toString(36)}`,
    name: css.name ?? fileName.replace(/\.[^.]+$/, ""),
    bg: bg ?? "#F3EEE6",
    me: me ?? "#FEE500",
    other: other ?? "#FFFFFF",
    radius: IMPORTED_RADIUS,
  };
}
