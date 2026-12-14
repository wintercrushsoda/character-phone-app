/**
 * 브라우저 탭의 아이콘(파비콘)과 제목 (시안 A2).
 * - 폰 목록 등: 앱 마크 + "캐릭터 폰"
 * - 폰 안: 첫 페어 캐릭터 사진(동그라미) + "{폰 이름} · 캐릭터 폰". 사진이 없으면 첫 글자 + 폰 색
 * - 다른 탭을 보는 동안 답장이 오면 제목 앞에 "(N)", 아이콘 오른쪽 위에 빨간 점. 돌아오면 없앤다
 */

export const APP_TITLE = "캐릭터 폰";

/** 탭 제목 */
export function tabTitle(phoneName: string | null, unseen: number): string {
  const base = phoneName ? `${phoneName} · ${APP_TITLE}` : APP_TITLE;
  return unseen > 0 ? `(${unseen}) ${base}` : base;
}

/** 탭 아이콘으로 그릴 것 */
export type TabFace =
  | { kind: "mark" }
  | { kind: "photo"; url: string }
  | { kind: "letter"; letter: string; bg: string; fg: string };

const SIZE = 64;
const DOT = "#FF3B30";
/** 점 둘레 고리: 브라우저 탭 줄 색에 가깝게 */
const DOT_RING = "#2A2A30";

/** 원래 index.html에 있던 아이콘 주소 (앱 마크). 처음 한 번 적어 둔다 */
let original: { el: HTMLLinkElement; href: string }[] | null = null;
function icons(): { el: HTMLLinkElement; href: string }[] {
  if (!original)
    original = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')].map(
      (el) => ({ el, href: el.getAttribute("href") ?? "" }),
    );
  return original;
}

/** 탭 아이콘을 바꾼다. url이 null이면 원래 앱 마크로 */
function setIcon(url: string | null) {
  for (const { el, href } of icons()) {
    const next = url ?? href;
    if (el.getAttribute("href") !== next) el.setAttribute("href", next);
    // 그린 그림은 PNG라서 type을 맞춰 둔다 (svg 줄도 PNG를 받게)
    if (url) el.removeAttribute("type");
    else if (href.endsWith(".svg")) el.type = "image/svg+xml";
    else el.type = "image/png";
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function roundRect(g: CanvasRenderingContext2D, r: number) {
  g.beginPath();
  g.roundRect(0, 0, SIZE, SIZE, r);
}

/** 아이콘 하나를 그려 PNG 주소로. 그릴 수 없으면 null */
async function draw(face: TabFace, dot: boolean, mark: string): Promise<string | null> {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const g = c.getContext("2d");
  if (!g) return null;
  if (face.kind === "photo") {
    const img = await loadImage(face.url);
    if (!img) return draw({ kind: "mark" }, dot, mark);
    g.save();
    g.beginPath();
    g.arc(SIZE / 2, SIZE / 2, SIZE / 2, 0, Math.PI * 2);
    g.clip();
    // 가운데를 네모로 잘라 꽉 채운다
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    g.drawImage(
      img,
      (img.naturalWidth - s) / 2,
      (img.naturalHeight - s) / 2,
      s,
      s,
      0,
      0,
      SIZE,
      SIZE,
    );
    g.restore();
  } else if (face.kind === "letter") {
    g.fillStyle = face.bg;
    roundRect(g, 16);
    g.fill();
    g.fillStyle = face.fg;
    g.font = "700 40px -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(face.letter, SIZE / 2, SIZE / 2 + 2);
  } else {
    const img = await loadImage(mark);
    if (img) g.drawImage(img, 0, 0, SIZE, SIZE);
  }
  if (dot) {
    // 오른쪽 위 빨간 점 (16px 기준 7px + 고리 1.5px)
    g.beginPath();
    g.arc(SIZE - 14, 14, 14, 0, Math.PI * 2);
    g.fillStyle = DOT_RING;
    g.fill();
    g.beginPath();
    g.arc(SIZE - 14, 14, 10, 0, Math.PI * 2);
    g.fillStyle = DOT;
    g.fill();
  }
  try {
    return c.toDataURL("image/png");
  } catch {
    return null;
  }
}

let turn = 0;

/** 탭 제목과 아이콘을 맞춘다. 앞서 부른 것이 늦게 끝나도 마지막 것만 남는다 */
export async function applyTab(phoneName: string | null, face: TabFace, unseen: number) {
  const title = tabTitle(phoneName, unseen);
  if (document.title !== title) document.title = title;
  const mine = ++turn;
  const list = icons();
  if (face.kind === "mark" && unseen === 0) {
    setIcon(null);
    return;
  }
  const mark = list.find((x) => x.href.endsWith(".svg"))?.href ?? list[0]?.href ?? "";
  const url = await draw(face, unseen > 0, mark);
  if (mine === turn) setIcon(url);
}
