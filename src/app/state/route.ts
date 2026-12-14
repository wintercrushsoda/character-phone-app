import { useSyncExternalStore } from "react";

/**
 * 주소 → 지금 볼 화면.
 * - ② 내 서버: 진짜 주소 `/p/<폰ID>/` (폰마다 따로 설치하려면 주소가 달라야 한다)
 * - ① 바로 쓰기: 파일 하나라서 `#/p/<폰ID>` 로 나눈다
 * 캐릭터·나·페어 화면은 폰 밖(폰 관리)에 있다. `id`가 "new"면 새로 만들기.
 */
export type Route =
  | { name: "phones" }
  | {
      name: "phone";
      phoneId: string;
      /** 바로 열 폰 안 앱 (`/p/<폰>/<앱>/`). 내 앱은 "custom:폴더이름" */
      app?: string;
      /** 바로 열 페어 대화방 (`/p/<폰>/chat/<페어>/`) */
      chat?: string;
    }
  | { name: "profiles" }
  | { name: "character"; id: string }
  | { name: "persona"; id: string }
  | { name: "pair"; id: string }
  | { name: "phonePairs"; phoneId: string }
  | { name: "phoneWallpaper"; phoneId: string }
  | { name: "pairNew"; phoneId: string }
  | { name: "phoneNew" }
  | { name: "aiSettings"; start?: "firstTalk" }
  | { name: "setupKey" }
  | { name: "setupInstall" }
  | { name: "guide" }
  | { name: "phoneInstall"; phoneId: string }
  | { name: "devices" }
  | { name: "backup" }
  | { name: "join" };

const quick = import.meta.env.MODE === "quick";

/** 주소 모양 → 화면. 새 화면은 여기에 한 줄 더한다 */
const PATTERNS: [RegExp, (id: string, sub: string) => Route][] = [
  [/^\/p\/([^/]+)\/?$/, (id) => ({ name: "phone", phoneId: id })],
  // 폰 하나 설치 (시안 E6). 그 폰의 설치 정보가 머리에 들어가야 해서 폰 주소 아래에 둔다
  [/^\/p\/([^/]+)\/install\/?$/, (id) => ({ name: "phoneInstall", phoneId: id })],
  // 폰 안 앱·대화방 바로가기. 주소창에서 복사하면 그대로 바로가기 링크다
  [/^\/p\/([^/]+)\/chat\/([^/]+)\/?$/, (id, pair) => ({ name: "phone", phoneId: id, chat: pair })],
  [/^\/p\/([^/]+)\/([^/]+)\/?$/, (id, app) => ({ name: "phone", phoneId: id, app })],
  // 프로필 = 캐릭터 + 나 한 목록 (시안 S1 B안). 예전 캐릭터·나 목록 주소도 여기로
  [/^\/(profiles|characters|me)\/?$/, () => ({ name: "profiles" })],
  [/^\/characters\/([^/]+)\/?$/, (id) => ({ name: "character", id })],
  [/^\/me\/([^/]+)\/?$/, (id) => ({ name: "persona", id })],
  [/^\/pairs\/([^/]+)\/?$/, (id) => ({ name: "pair", id })],
  [/^\/phones\/new\/?$/, () => ({ name: "phoneNew" })],
  [/^\/phones\/([^/]+)\/pairs\/?$/, (id) => ({ name: "phonePairs", phoneId: id })],
  [/^\/phones\/([^/]+)\/wallpaper\/?$/, (id) => ({ name: "phoneWallpaper", phoneId: id })],
  [/^\/phones\/([^/]+)\/pairs\/new\/?$/, (id) => ({ name: "pairNew", phoneId: id })],
  [/^\/settings\/ai\/?$/, () => ({ name: "aiSettings" })],
  // 먼저 톡 하루 한도 칸으로 바로 (잠금화면 한도 알림에서 연다)
  [/^\/settings\/ai\/first-talk\/?$/, () => ({ name: "aiSettings", start: "firstTalk" })],
  [/^\/setup\/key\/?$/, () => ({ name: "setupKey" })],
  [/^\/setup\/install\/?$/, () => ({ name: "setupInstall" })],
  [/^\/setup\/guide\/?$/, () => ({ name: "guide" })],
  [/^\/settings\/devices\/?$/, () => ({ name: "devices" })],
  [/^\/settings\/backup\/?$/, () => ({ name: "backup" })],
  [/^\/join\/?$/, () => ({ name: "join" })],
];

export function parseRoute(path: string, hash: string): Route {
  const target = quick ? hash.replace(/^#/, "") : path;
  for (const [re, make] of PATTERNS) {
    const m = re.exec(target);
    if (m) return make(decodeURIComponent(m[1] ?? ""), decodeURIComponent(m[2] ?? ""));
  }
  return { name: "phones" };
}

const href = (path: string) => (quick ? `#${path}` : path);
const seg = (id: string) => encodeURIComponent(id);

/** 폰 화면 주소 (링크 href에 그대로 쓴다) */
export function phoneHref(phoneId: string): string {
  return href(`/p/${seg(phoneId)}/`);
}

/** 폰 안 앱 바로가기 주소. 내 앱은 "custom:폴더이름" */
export function phoneAppHref(phoneId: string, app: string): string {
  // 내 앱의 "custom:"은 주소에 그대로 써도 되는 글자라 읽기 쉽게 둔다
  const name = app.startsWith("custom:") ? `custom:${seg(app.slice(7))}` : seg(app);
  return href(`/p/${seg(phoneId)}/${name}/`);
}

/** 폰 안 페어 대화방 바로가기 주소 */
export function phoneChatHref(phoneId: string, pairId: string): string {
  return href(`/p/${seg(phoneId)}/chat/${seg(pairId)}/`);
}

/**
 * 폰 안에서 연 앱·대화방을 주소창에만 적는다 (기록 칸을 늘리지 않고, 화면도 다시 고르지 않는다).
 * 새로고침하거나 주소를 복사해 다시 열면 그 앱·대화방으로 바로 들어온다.
 */
export function showInAddress(to: string) {
  const now = location.pathname + location.search + location.hash;
  const next = new URL(to, location.href);
  if (now === next.pathname + next.search + next.hash) return;
  history.replaceState(history.state, "", to);
}

export const homeHref = href("/");
export const profilesHref = href("/profiles/");
/** id 대신 "new"면 새로 만들기 */
export const characterHref = (id: string) => href(`/characters/${seg(id)}/`);
export const personaHref = (id: string) => href(`/me/${seg(id)}/`);
export const pairHref = (id: string) => href(`/pairs/${seg(id)}/`);
export const aiSettingsHref = href("/settings/ai/");
/** 설정 › AI 사용량 › 먼저 톡 하루 한도 */
export const firstTalkLimitHref = href("/settings/ai/first-talk/");
/** 첫 설정 2단계 AI 키 (② 내 서버, 시안 E2). 설치 비밀번호(E1) 다음에 여기로 보낸다 */
export const setupKeyHref = href("/setup/key/");
/** 첫 설정 3단계 설치 + 알림 (② 내 서버, 시안 E3). AI 키(E2) 다음 */
export const setupInstallHref = href("/setup/install/");
/** 처음 쓰는 사람 길잡이 (시안 W1·W2). 내 서버는 설치 비밀번호(E1) 다음, 바로 쓰기는 처음 열 때 */
export const guideHref = href("/setup/guide/");
/** 폰 하나를 홈 화면에 따로 설치 (폰 관리 → 꾸미기 → 홈 화면에 설치, 시안 E6) */
export const phoneInstallHref = (phoneId: string) => href(`/p/${seg(phoneId)}/install/`);
/** 기기 (폰 관리 → 메뉴 → 기기, 시안 E4. ② 내 서버만) */
export const devicesHref = href("/settings/devices/");
/** 백업 (폰 관리 → 메뉴 → 백업, 시안 B1·B2) */
export const backupHref = href("/settings/backup/");
/** 새 기기에서 숫자로 연결 (시안 E5). QR은 이 주소 뒤에 #<숫자>를 붙인다 */
export const joinHref = href("/join/");
/** 폰에 담긴 페어 (폰 관리 → 꾸미기 → 페어) */
export const phonePairsHref = (phoneId: string) => href(`/phones/${seg(phoneId)}/pairs/`);
/** 꾸미기 · 배경 (폰 관리 → 꾸미기 → 배경, P-07) */
export const phoneWallpaperHref = (phoneId: string) => href(`/phones/${seg(phoneId)}/wallpaper/`);
/** 새 페어를 만들어 이 폰에 담기 */
export const pairNewHref = (phoneId: string) => href(`/phones/${seg(phoneId)}/pairs/new/`);
export const phoneNewHref = href("/phones/new/");

const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("popstate", fn);
  window.addEventListener("hashchange", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("popstate", fn);
    window.removeEventListener("hashchange", fn);
  };
}

const snapshot = () => location.pathname + location.hash;

/**
 * 다른 화면으로 이동. 뒤로 가기로 돌아올 수 있다.
 * replace면 지금 자리를 바꾼다 (새로 만든 뒤 "new" 주소를 그 번호 주소로 바꿀 때).
 */
export function navigate(to: string, { replace = false } = {}) {
  // 앱 안에서 옮긴 기록이라는 표시. goBack이 이걸 보고 브라우저 뒤로 가기를 쓸지 정한다
  if (replace) history.replaceState(history.state, "", to);
  else history.pushState({ inApp: true }, "", to);
  for (const fn of listeners) fn();
}

/** 앱 안에서 온 화면이면 그 화면으로, 주소를 바로 열었으면 fallback으로 */
export function goBack(fallback: string) {
  if ((history.state as { inApp?: boolean } | null)?.inApp) history.back();
  else navigate(fallback, { replace: true });
}

/**
 * 주소를 바로 열고 들어왔을 때(폰·캐릭터 화면 등) 뒤로 가기가 사이트 밖으로 나가지 않게,
 * 기록 맨 앞에 폰 관리 칸을 하나 깔아 둔다. 홈 화면에 설치한 앱(standalone)은 그대로 둔다.
 */
function seedHistory() {
  if (typeof window === "undefined" || (history.state as { inApp?: boolean } | null)?.inApp) return;
  const route = parseRoute(location.pathname, location.hash);
  if (
    route.name === "phones" ||
    route.name === "join" ||
    route.name === "setupKey" ||
    route.name === "guide" ||
    route.name === "setupInstall"
  )
    return;
  if (matchMedia?.("(display-mode: standalone)").matches) return;
  const here = location.pathname + location.search + location.hash;
  history.replaceState(null, "", homeHref);
  history.pushState({ inApp: true }, "", here);
}
seedHistory();

export function useRoute(): Route {
  useSyncExternalStore(subscribe, snapshot);
  return parseRoute(location.pathname, location.hash);
}

const OPEN_CHAT_KEY = "cp.openChat";

/**
 * "대화 시작하기": 다음에 이 폰을 열면 (잠금을 푼 뒤) 메신저에서 이 페어 대화방을 바로 연다.
 * 잠금화면·잠금 암호는 그대로 거친다.
 */
export function openChatNext(phoneId: string, pairId: string) {
  sessionStorage.setItem(OPEN_CHAT_KEY, JSON.stringify({ phoneId, pairId }));
}

/** 이 폰에서 바로 열 대화방이 있으면 꺼내고 지운다 (한 번만) */
export function takeOpenChat(phoneId: string): string | null {
  const raw = sessionStorage.getItem(OPEN_CHAT_KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { phoneId?: string; pairId?: string };
    if (v.phoneId !== phoneId || !v.pairId) return null;
    sessionStorage.removeItem(OPEN_CHAT_KEY);
    return v.pairId;
  } catch {
    sessionStorage.removeItem(OPEN_CHAT_KEY);
    return null;
  }
}

const OPEN_APP_KEY = "cp.openApp";

/** 폰에 들어가자마자 열 앱 (한 번만 꺼내 쓴다) */
export interface OpenApp {
  app: string;
  /**
   * enter = 폰 밖 메뉴에서 이 앱을 열려고 들어왔다 (잠금화면은 건너뛰고, 잠금 암호가 있으면 암호부터).
   * resume = 이 앱에서 폰 밖 화면(배경·페어·앱 설정)에 다녀왔다. 자동 잠금 시간 안에 돌아오면 잠금 없이 그 앱으로.
   */
  how: "enter" | "resume";
  /** 저장한 때 (resume이 자동 잠금 시간을 넘겼는지 본다) */
  at: number;
  /** 앱을 닫으면 돌아갈 폰 밖 화면 주소. 폰 밖에서 이 앱을 열었을 때만 있다 */
  returnTo?: string;
}

/**
 * 폰 안 앱을 다음에 그 폰에 들어갈 때 바로 연다.
 * - 폰 밖 메뉴(폰 목록·앱 설정)에서 "폰 설정 열기": how = "enter", returnTo = 지금 화면
 * - 폰 설정에서 배경·페어·앱 설정에 다녀올 때: how = "resume" (처음 들어온 곳 returnTo는 이어 간다)
 */
export function openAppNext(
  phoneId: string,
  app: string,
  how: OpenApp["how"] = "resume",
  returnTo?: string,
) {
  const back = returnTo ?? (how === "resume" ? appReturnOf(phoneId) : undefined);
  const v = { phoneId, app, how, at: Date.now(), returnTo: back };
  sessionStorage.setItem(OPEN_APP_KEY, JSON.stringify(v));
}

const APP_RETURN_KEY = "cp.appReturn";

/**
 * 폰 밖에서 연 앱이 닫히면 돌아갈 곳을 기억한다 (폰 밖 화면에 다녀와도 이어 가도록).
 * href가 없으면 지운다 (앱을 닫았을 때)
 */
export function rememberAppReturn(phoneId: string, href: string | undefined) {
  if (href) sessionStorage.setItem(APP_RETURN_KEY, JSON.stringify({ phoneId, href }));
  else sessionStorage.removeItem(APP_RETURN_KEY);
}

/** 이 폰에서 지금 연 앱이 폰 밖 어디에서 열렸는지 (없으면 undefined) */
export function appReturnOf(phoneId: string): string | undefined {
  try {
    const v = JSON.parse(sessionStorage.getItem(APP_RETURN_KEY) ?? "null") as {
      phoneId?: string;
      href?: string;
    } | null;
    return v?.phoneId === phoneId && v.href ? v.href : undefined;
  } catch {
    return undefined;
  }
}

/** 이 폰에서 다시 열 앱이 있으면 꺼내고 지운다 (한 번만) */
export function takeOpenApp(phoneId: string): OpenApp | null {
  const raw = sessionStorage.getItem(OPEN_APP_KEY);
  if (!raw) return null;
  sessionStorage.removeItem(OPEN_APP_KEY);
  try {
    const v = JSON.parse(raw) as Partial<OpenApp> & { phoneId?: string };
    if (v.phoneId !== phoneId || !v.app) return null;
    return {
      app: v.app,
      how: v.how === "enter" ? "enter" : "resume",
      at: Number(v.at) || 0,
      returnTo: typeof v.returnTo === "string" ? v.returnTo : undefined,
    };
  } catch {
    return null;
  }
}
