import { saveCommonImage } from "@app/photos";
import { type Insets, imageCandidates, type KthemeImage, readKthemeCss, toHex } from "@core/themes";
import type { ImportedChatTheme, KakaoBubble, KakaoLook } from "@core/types";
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

/** 압축 안 그림 하나: 바이트와 배율(@3x면 3) */
interface Found {
  bytes: Uint8Array;
  scale: number;
}

/** 대화방 바탕 그림은 이 폭(px)까지 줄인다 (390pt 화면의 3배) */
const BG_MAX_W = 1170;
/** 기본 프로필 그림은 이 크기(px)까지 */
const PROFILE_MAX = 132;

const blobOf = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>]);

/** 그림을 maxW 폭까지 줄여 투명을 살린 WebP(안 되면 PNG)로 */
async function shrinkKeepAlpha(bytes: Uint8Array, maxW: number) {
  const bmp = await createImageBitmap(blobOf(bytes));
  const k = Math.min(1, maxW / bmp.width);
  const w = Math.round(bmp.width * k);
  const h = Math.round(bmp.height * k);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob>((ok, no) =>
    canvas.toBlob((b) => (b ? ok(b) : no(new Error("toBlob"))), "image/webp", 0.9),
  );
  return { blob, w, h, k };
}

const dataUrl = (blob: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });

/**
 * 말풍선 그림 → 테마에 넣을 모양. 늘어나는 자리가 없으면 그림 가운데.
 * 그림은 그대로(작다) data: 주소로 넣는다. 너무 크면 2배 크기로 줄인다.
 */
async function bubbleOf(
  found: Found,
  spec: KthemeImage,
  inset: Insets | null,
): Promise<KakaoBubble | null> {
  const bmp = await createImageBitmap(blobOf(found.bytes)).catch(() => null);
  if (!bmp) return null;
  const w = bmp.width / found.scale;
  const h = bmp.height / found.scale;
  bmp.close();
  let src: string;
  if (found.bytes.length <= 24 * 1024) {
    src = await dataUrl(new Blob([found.bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }));
  } else {
    src = await dataUrl((await shrinkKeepAlpha(found.bytes, Math.round(w * 2))).blob);
  }
  const capX = spec.capX >= 0 && spec.capX < w ? spec.capX : Math.floor(w / 2);
  const capY = spec.capY >= 0 && spec.capY < h ? spec.capY : Math.floor(h / 2);
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    src,
    w: round(w),
    h: round(h),
    capX,
    capY,
    inset: inset ?? [Math.min(capY, 10), Math.min(capX, 12), 8, 12],
  };
}

/**
 * 카카오톡 테마 파일(아이폰용 .ktheme)을 채팅방 테마로 만든다 (T-04).
 * 색(바탕 · 말풍선 가운데 색)과 함께 말풍선 그림(늘어나는 자리 · 글자 자리), 바탕 그림,
 * 말풍선 글자 색, 입력창 색, 기본 프로필 그림을 가져온다. 글꼴은 테마 파일에 없어서 못 가져온다.
 * 읽을 수 없는 파일이면 null.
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
  const find = async (file: string | null): Promise<Found | null> => {
    if (!file) return null;
    for (const name of imageCandidates(file)) {
      const e = entries.find((x) => x.name.toLowerCase() === (dir + name).toLowerCase());
      if (e) return { bytes: await e.read(), scale: Number(name.match(/@(\d)x\./)?.[1] ?? 1) };
    }
    return null;
  };
  const color = async (file: string | null, whole = false) => {
    const f = await find(file);
    return f ? middleColor(f.bytes, whole).catch(() => null) : null;
  };
  const [bg, me, other] = await Promise.all([
    css.bg ? Promise.resolve(css.bg) : color(css.bgImage, true),
    color(css.meImage),
    color(css.otherImage),
  ]);
  const kakao = await kakaoLook(css, find).catch(() => undefined);
  if (!bg && !me && !other) return null;
  return {
    id: `k${Date.now().toString(36)}`,
    name: css.name ?? fileName.replace(/\.[^.]+$/, ""),
    bg: bg ?? "#F3EEE6",
    me: me ?? "#FEE500",
    other: other ?? "#FFFFFF",
    radius: IMPORTED_RADIUS,
    ...(kakao ? { kakao } : {}),
  };
}

/** 그림으로 된 모양. 하나도 못 읽으면 undefined */
async function kakaoLook(
  css: ReturnType<typeof readKthemeCss>,
  find: (file: string | null) => Promise<Found | null>,
): Promise<KakaoLook | undefined> {
  const bubble = async (spec: KthemeImage | null, inset: Insets | null) => {
    const f = spec && (await find(spec.file));
    return f && spec ? ((await bubbleOf(f, spec, inset)) ?? undefined) : undefined;
  };
  const [me, meGroup, other, otherGroup] = await Promise.all([
    bubble(css.me, css.meInsets),
    css.meGroup?.file === css.me?.file
      ? Promise.resolve(undefined)
      : bubble(css.meGroup, css.meGroupInsets),
    bubble(css.other, css.otherInsets),
    css.otherGroup?.file === css.other?.file
      ? Promise.resolve(undefined)
      : bubble(css.otherGroup, css.otherGroupInsets),
  ]);
  const bgFound = await find(css.bgImage);
  let bgImageId: string | undefined;
  if (bgFound) {
    const shrunk = await shrinkKeepAlpha(bgFound.bytes, BG_MAX_W).catch(() => null);
    if (shrunk) bgImageId = await saveCommonImage(shrunk.blob, shrunk.w, shrunk.h);
  }
  const profileFound = await find(css.profileImage);
  const profile = profileFound
    ? await shrinkKeepAlpha(profileFound.bytes, PROFILE_MAX)
        .then((x) => dataUrl(x.blob))
        .catch(() => undefined)
    : undefined;
  const look: KakaoLook = {
    ...(bgImageId ? { bgImageId } : {}),
    ...(me ? { me } : {}),
    ...(meGroup ? { meGroup } : {}),
    ...(other ? { other } : {}),
    ...(otherGroup ? { otherGroup } : {}),
    ...(css.meInk ? { meInk: css.meInk } : {}),
    ...(css.otherInk ? { otherInk: css.otherInk } : {}),
    ...(css.inputBg ? { inputBg: css.inputBg } : {}),
    ...(profile ? { profile } : {}),
  };
  return Object.keys(look).length ? look : undefined;
}

/** 안드로이드용 테마(.apk)인지 (아직 못 읽는다: 그림 이름이 뒤섞여 있고 꾸밈 값이 이진 파일에 들어 있다) */
export function isApkTheme(fileName: string): boolean {
  return /\.apk$/i.test(fileName);
}
