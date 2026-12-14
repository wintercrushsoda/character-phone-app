/**
 * 진단 정보 (D-07). 문제가 생겼을 때 사용자가 복사해서 Issues에 붙여 넣는 글.
 * 버전 · 연결 상태 · 마지막 오류를 담고, API 키처럼 비밀스러운 값은 절대 넣지 않는다.
 * 브라우저에서 값을 모으는 일은 app/diag가 하고, 여기서는 받은 값으로 글만 만든다.
 */

/** 진단에 담을 값. 키 자체는 받지 않고 "있음/없음"만 받는다 */
export interface DiagInfo {
  /** 앱 버전 (빌드 때 정한 값, 예: "a1b2c3d") */
  version: string;
  /** 빌드한 날짜 (예: "2026-12-14"). 모르면 빈 글 */
  builtAt: string;
  /** ② 내 서버 · ① 바로 쓰기 */
  mode: "server" | "quick";
  /** 서버 연결 상태 한 줄 (backend.status()의 label) */
  server: { ok: boolean; label: string };
  online: boolean;
  /** 기기 종류 · 브라우저 이름 */
  device: { platform: string; browser: string };
  /** 홈 화면에 설치해서 열었는지 */
  standalone: boolean;
  screen: { w: number; h: number };
  /** 알림 권한 상태 (granted · denied · default · ios · unsupported 등) */
  push: string;
  ai: { provider: string; model: string; keys: Record<string, boolean> };
  counts: { phones: number; pairs: number; characters: number; personas: number };
  /** 마지막 백업이 며칠 전인지. 한 번도 안 했으면 null */
  backupDays: number | null;
  lastError: LastError | null;
  /** 진단을 만든 때 (ms) */
  now: number;
}

/** 마지막으로 난 오류 한 개 */
export interface LastError {
  at: number;
  /** 어디서 났는지 (예: "답장", "메모", "화면") */
  where: string;
  /** 오류 내용. 저장할 때 이미 scrub을 거친다 */
  message: string;
}

const HIDDEN = "[가림]";

/** 키처럼 보이는 글. 회사 키 모양 + 길게 이어진 무작위 글자 */
const SECRET_PATTERNS: RegExp[] = [
  /sk-ant-[A-Za-z0-9_-]+/g,
  /sk-[A-Za-z0-9_-]{16,}/g,
  /AIza[A-Za-z0-9_-]{20,}/g,
  /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /([?&](?:key|token|secret|password)=)[^&\s]+/gi,
  /[A-Za-z0-9_-]{32,}/g,
];

/** 글 안의 키·토큰처럼 보이는 부분을 가린다. 진단에 들어가는 글은 모두 이걸 거친다 */
export function scrub(text: string): string {
  let out = text;
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, (_m, prefix?: string) =>
      typeof prefix === "string" ? `${prefix}${HIDDEN}` : HIDDEN,
    );
  }
  return out;
}

/** 오류 내용은 너무 길면 자른다 (붙여 넣기 좋게) */
const MAX_ERROR = 300;

const pad = (n: number) => String(n).padStart(2, "0");

/** 사람이 읽는 시각 "2026-12-14 12:51" (이 기기 시간대) */
export function stamp(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const yesNo = (b: boolean) => (b ? "있음" : "없음");

/** 진단 글을 만든다. 마지막에 한 번 더 scrub해서 키가 섞여 들어가도 가린다 */
export function buildReport(info: DiagInfo): string {
  const keys = Object.entries(info.ai.keys)
    .map(([p, set]) => `${p} ${yesNo(set)}`)
    .join(", ");
  const err = info.lastError
    ? `${stamp(info.lastError.at)} · ${info.lastError.where} · ${info.lastError.message.slice(0, MAX_ERROR)}`
    : "없음";
  const lines = [
    "[캐릭터 폰 진단 정보]",
    `버전: ${info.version}${info.builtAt ? ` (${info.builtAt})` : ""}`,
    `쓰는 방식: ${info.mode === "server" ? "내 서버" : "바로 쓰기"}`,
    `서버: ${info.server.label}`,
    `인터넷: ${info.online ? "연결됨" : "끊김"}`,
    `기기: ${info.device.platform} · ${info.device.browser}${info.standalone ? " · 홈 화면 앱" : ""}`,
    `화면: ${info.screen.w}×${info.screen.h}`,
    `알림: ${info.push}`,
    `AI: ${info.ai.provider} · ${info.ai.model || "모델 없음"} · 키 ${keys}`,
    `데이터: 폰 ${info.counts.phones} · 페어 ${info.counts.pairs} · 캐릭터 ${info.counts.characters} · 나 ${info.counts.personas}`,
    `마지막 백업: ${info.backupDays === null ? "안 함" : `${info.backupDays}일 전`}`,
    `마지막 오류: ${err}`,
    `만든 때: ${stamp(info.now)}`,
    "(API 키는 들어 있지 않아요)",
  ];
  return scrub(lines.join("\n"));
}

/** userAgent에서 브라우저 이름만 (자세한 버전은 넣지 않는다) */
export function browserName(ua: string): string {
  const table: [RegExp, string][] = [
    [/KAKAOTALK/i, "카카오톡 안"],
    [/NAVER/i, "네이버 앱 안"],
    [/SamsungBrowser/i, "삼성 인터넷"],
    [/Whale/i, "웨일"],
    [/Edg(e|A|iOS)?\//, "Edge"],
    [/OPR\/|OPT\//, "Opera"],
    [/FxiOS|Firefox\//, "Firefox"],
    [/CriOS|Chrome\//, "Chrome"],
    [/Safari\//, "Safari"],
  ];
  for (const [re, name] of table) if (re.test(ua)) return name;
  return "알 수 없음";
}

/**
 * 새 버전 알림 (D-08). 화면 첫 파일(index.html)에서 시작 스크립트 주소를 찾는다.
 * 빌드할 때마다 이름에 내용 지문이 붙어서(/assets/index-XXXX.js), 주소가 다르면 새로 배포된 것이다.
 */
export function entryScriptOf(html: string): string | null {
  for (const m of html.matchAll(/<script\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/type=["']?module/i.test(tag)) continue;
    const src = /\ssrc=["']?([^"'\s>]+)/i.exec(tag)?.[1];
    if (src?.includes("/assets/")) return src;
  }
  return null;
}
