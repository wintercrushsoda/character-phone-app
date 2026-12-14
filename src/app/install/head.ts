import {
  firstLetter,
  type InstallTarget,
  MANAGER_BG,
  MANAGER_FG,
  MANAGER_NAME,
  manifestHref,
} from "@core/install";
import type { Phone } from "@core/types";

/**
 * 머리(head)의 설치 정보를 지금 주소에 맞춘다 (S-01).
 * `/p/<폰>/…`이면 그 폰의 이름·아이콘, 아니면 폰 관리 앱("내 폰").
 *
 * 안드로이드 Chrome은 처음 읽은 매니페스트로 설치 창을 준비해서, 화면을 그리기 전에(main.tsx) 한 번 맞춘다.
 * 그래서 폰 이름·색은 데이터가 오기 전에도 알 수 있게 이 기기에 따로 적어 둔다(rememberPhones).
 */

export const INSTALL_ENABLED = import.meta.env.MODE !== "quick";

const INFO_KEY = "cp.install.info";
type Info = Record<string, { name: string; bg: string; fg: string }>;

function readInfo(): Info {
  try {
    return JSON.parse(localStorage.getItem(INFO_KEY) ?? "{}") as Info;
  } catch {
    return {};
  }
}

/** 폰 → 설치 대상. 아이콘은 첫 화면 방울 색(c1) 바탕에 포인트 글자 색(soft) */
export function phoneTarget(phone: Pick<Phone, "id" | "name" | "colors">): InstallTarget {
  return { phoneId: phone.id, name: phone.name, bg: phone.colors.c1, fg: phone.colors.soft };
}

export const MANAGER_TARGET: InstallTarget = {
  phoneId: null,
  name: MANAGER_NAME,
  bg: MANAGER_BG,
  fg: MANAGER_FG,
};

/** 폰 이름·색을 적어 둔다. 바뀐 게 있을 때만 쓴다 */
export function rememberPhones(phones: Pick<Phone, "id" | "name" | "colors">[]) {
  if (!INSTALL_ENABLED) return;
  const next: Info = {};
  for (const p of phones) {
    const t = phoneTarget(p);
    next[p.id] = { name: t.name, bg: t.bg, fg: t.fg };
  }
  const raw = JSON.stringify(next);
  try {
    if (localStorage.getItem(INFO_KEY) !== raw) localStorage.setItem(INFO_KEY, raw);
  } catch {
    // 저장이 막혀 있으면 폰 관리 앱 정보로 둔다
  }
}

/** 주소 속 폰 번호 (`/p/<폰>/…`) */
export function phoneIdOfPath(path: string): string | null {
  const m = /^\/p\/([^/]+)\//.exec(path.endsWith("/") ? path : `${path}/`);
  return m?.[1] ? decodeURIComponent(m[1]) : null;
}

/** 지금 주소의 설치 대상. 그 폰을 아직 모르면 null */
export function targetOfPath(path: string): InstallTarget | null {
  const id = phoneIdOfPath(path);
  if (!id) return MANAGER_TARGET;
  const info = readInfo()[id];
  return info ? { phoneId: id, ...info } : null;
}

function setLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    document.head.append(el);
  }
  if (el.getAttribute("href") !== href) el.setAttribute("href", href);
}

function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.name = name;
    document.head.append(el);
  }
  if (el.content !== content) el.content = content;
}

/** 아이폰 홈 화면 아이콘은 PNG만 받아서, 이 자리에서 그려 넣는다 (180×180) */
const touchIcons = new Map<string, string>();
function touchIcon(t: InstallTarget): string {
  if (!t.phoneId) return "/icons/apple-touch-icon.png";
  const key = `${t.bg}${t.fg}${t.name}`;
  const hit = touchIcons.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 180;
  const g = c.getContext("2d");
  if (!g) return "/icons/apple-touch-icon.png";
  g.fillStyle = t.bg;
  g.fillRect(0, 0, 180, 180);
  g.fillStyle = t.fg;
  g.font = "700 72px -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(firstLetter(t.name), 90, 94);
  const url = c.toDataURL("image/png");
  touchIcons.set(key, url);
  return url;
}

/** 지금 머리에 들어 있는 매니페스트 주소 */
export function currentManifest(): string | null {
  return document.head.querySelector('link[rel="manifest"]')?.getAttribute("href") ?? null;
}

/** 설치 대상에 맞게 머리를 바꾼다. 대상을 모르면(그 폰 정보가 아직 없음) 그대로 둔다 */
export function applyInstallHead(t: InstallTarget | null) {
  if (!INSTALL_ENABLED || !t) return;
  setLink("manifest", manifestHref(t));
  setLink("apple-touch-icon", touchIcon(t));
  setMeta("apple-mobile-web-app-title", t.name);
}
