import { AI_PROXY_BASE, type ProviderId } from "@core/ai";

/**
 * ① 바로 쓰기: 키는 이 기기에만, 브라우저가 AI 회사에 바로 보낸다 (결정 0012).
 * ② 내 서버: 키는 서버에 잠가 두고, AI 요청도 서버를 거친다 (A-08).
 * `vite build --mode quick`에서는 SERVER_MODE가 false로 정해져 서버 쪽 길이 빠진다.
 */
export const SERVER_MODE = import.meta.env.MODE !== "quick";

/** 서버 모드에서 SDK에 넣는 자리 채움 값. 진짜 키는 서버가 붙인다 */
export const SERVER_KEY_PLACEHOLDER = "server";

/** 서버를 거쳐 AI를 부르는 주소 */
export function proxyBase(p: ProviderId): string {
  return `${location.origin}${AI_PROXY_BASE}/${p}`;
}
