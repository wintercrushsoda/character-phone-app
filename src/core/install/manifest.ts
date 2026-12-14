/**
 * 홈 화면 설치 정보 (S-01). 폰마다 주소·이름·아이콘이 따로라 서버가 그때그때 만들어 준다.
 * 서버는 아무것도 저장하지 않는다. 화면이 주소 뒤에 이름과 색을 붙여 보내면 그대로 돌려줄 뿐이다.
 */

/** 폰 하나를 설치할 때 필요한 것. 폰 관리 앱("내 폰")은 phoneId가 null */
export interface InstallTarget {
  phoneId: string | null;
  name: string;
  /** 아이콘 바탕색 · 글자색 (#RRGGBB) */
  bg: string;
  fg: string;
}

/** 처음 설치하는 아이콘은 폰 관리 앱 (결정 0007) */
export const MANAGER_NAME = "내 폰";
export const MANAGER_BG = "#2A2730";
export const MANAGER_FG = "#F4F1F3";
/** 화면 맨 뒤 바탕 (DESIGN_STANDARD bg). 설치 앱을 열 때 잠깐 보이는 색 */
export const APP_BG = "#0E0E12";

const HEX = /^#[0-9a-fA-F]{6}$/;
const MAX_NAME = 40;

/** 이상한 값이 오면 기본값으로. 주소로 들어오는 값이라 믿지 않는다 */
export function cleanColor(v: string | null | undefined, fallback: string): string {
  return v && HEX.test(v) ? v.toUpperCase() : fallback;
}

/** 줄바꿈·제어 문자를 빼고 길이를 자른다 */
export function cleanName(v: string | null | undefined, fallback: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: 제어 문자를 걸러 내려는 것
  const t = (v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return t ? Array.from(t).slice(0, MAX_NAME).join("") : fallback;
}

/** 아이콘에 넣을 첫 글자 ("리아의 폰" → "리") */
export function firstLetter(name: string): string {
  const seg =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? new Intl.Segmenter("ko", { granularity: "grapheme" })
          .segment(name)
          [Symbol.iterator]()
          .next().value?.segment
      : Array.from(name)[0];
  return seg ?? "";
}

/** 폰 ID는 주소에 그대로 들어가니 안전한 글자만 받는다 */
export function cleanPhoneId(v: string | null | undefined): string | null {
  return v && /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : null;
}

/** 폰 화면 주소 (설치한 아이콘을 누르면 열리는 곳) */
export const phoneStartUrl = (phoneId: string) => `/p/${phoneId}/`;

/** 주소 뒤에 붙일 값 (`a=1&b=2`). 빈 값은 뺀다 */
function query(pairs: [string, string | null][]): string {
  return pairs
    .filter((p): p is [string, string] => p[1] !== null)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
}

/** 화면이 `<link rel="manifest">`에 넣는 주소 */
export function manifestHref(t: InstallTarget): string {
  return `/api/install/manifest?${query([
    ["phone", t.phoneId],
    ["name", t.name],
    ["bg", t.bg],
    ["fg", t.fg],
  ])}`;
}

/** 아이콘 그림 주소 (SVG) */
export function iconHref(t: InstallTarget): string {
  return `/api/install/icon.svg?${query([
    ["letter", t.phoneId ? firstLetter(t.name) : null],
    ["bg", t.bg],
    ["fg", t.fg],
  ])}`;
}

/** 주소 뒤의 값을 읽는 것 (URLSearchParams와 같은 모양) */
export interface QueryReader {
  get(name: string): string | null | undefined;
}

/** 주소 뒤의 값 → 설치 대상. 서버가 쓴다 */
export function targetFromQuery(q: QueryReader): InstallTarget {
  const phoneId = cleanPhoneId(q.get("phone"));
  return {
    phoneId,
    name: cleanName(q.get("name"), phoneId ? "캐릭터 폰" : MANAGER_NAME),
    bg: cleanColor(q.get("bg"), MANAGER_BG),
    fg: cleanColor(q.get("fg"), MANAGER_FG),
  };
}

/**
 * 매니페스트 본문. 폰마다 id·주소 범위(scope)가 달라서 홈 화면에 앱이 따로 생긴다 (결정 0006 시험).
 * 폰 관리 앱은 `/` 전체, 폰은 `/p/<ID>/`만.
 */
export function buildManifest(t: InstallTarget): Record<string, unknown> {
  const start = t.phoneId ? phoneStartUrl(t.phoneId) : "/";
  const icon = iconHref(t);
  return {
    id: start,
    name: t.name,
    short_name: t.name,
    start_url: start,
    scope: start,
    display: "standalone",
    orientation: "portrait",
    background_color: APP_BG,
    theme_color: APP_BG,
    lang: "ko",
    icons: t.phoneId
      ? [
          { src: icon, sizes: "any", type: "image/svg+xml", purpose: "any" },
          { src: icon, sizes: "any", type: "image/svg+xml", purpose: "maskable" },
        ]
      : [
          { src: "/icons/manager-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/manager-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          {
            src: "/icons/manager-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          { src: icon, sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
  };
}

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * 아이콘 그림. 꽉 찬 바탕색 위에 가운데 글자 하나 (시안 E6).
 * 모서리는 그리지 않는다: 폰이 알아서 둥글게 자른다. 글자는 가운데 60% 안에 둬서 동그랗게 잘려도 남는다.
 * 폰 관리 앱은 글자 대신 폰 두 대 선 그림 (시안 E3 "내 폰").
 */
export function iconSvg(bg: string, fg: string, letter: string | null): string {
  const body = letter
    ? `<text x="256" y="256" dy=".35em" text-anchor="middle" font-family="-apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif" font-size="200" font-weight="700" fill="${fg}">${xml(letter)}</text>`
    : `<g transform="translate(112 112) scale(12)" fill="none" stroke="${fg}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="10" height="16" rx="2.5"/><path d="M5.5 6.5v11a3 3 0 0 0 3 3h7"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/>${body}</svg>`;
}
