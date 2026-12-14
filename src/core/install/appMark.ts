/**
 * 앱 마크 (시안 A2): 겹친 두 폰 + 앞 폰 안 분홍 말풍선, 바탕 #16161B.
 * 파비콘, 폰 관리 앱 설치 아이콘, 아이폰 홈 화면 아이콘이 모두 이 그림이다.
 * 그림은 64칸 기준. 안드로이드 동그라미 자름에 맞춰 가운데 80% 안에 들어간다.
 */
export const APP_MARK_BG = "#16161B";

const MARK =
  '<path d="M19 22v24a6 6 0 0 0 6 6h14" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="3.6" stroke-linecap="round"/>' +
  '<rect x="24" y="12" width="22" height="36" rx="6" fill="none" stroke="#FFFFFF" stroke-width="3.6"/>' +
  '<path d="M39.5 18.5c-4.4 0-8 2.6-8 5.9 0 1.9 1.2 3.6 3.1 4.7l-.7 3 3.3-1.8c.7.2 1.5.2 2.3.2 4.4 0 8-2.6 8-5.9s-3.6-6.1-8-6.1z" fill="#F0CDD8" transform="translate(-4.5 1)"/>';

/**
 * 앱 마크 SVG.
 * - round: 둥근 네모(파비콘·일반 아이콘)
 * - full: 꽉 찬 네모(아이폰처럼 폰이 알아서 둥글게 자르는 곳)
 * - maskable: 꽉 찬 네모 + 그림을 80%로 줄여 동그랗게 잘려도 남게
 */
export function appMarkSvg(shape: "round" | "full" | "maskable" = "round", size = 64): string {
  const rx = shape === "round" ? 14 : 0;
  const mark =
    shape === "maskable" ? `<g transform="translate(6.4 6.4) scale(0.8)">${MARK}</g>` : MARK;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64"><title>캐릭터 폰</title><rect width="64" height="64" rx="${rx}" fill="${APP_MARK_BG}"/>${mark}</svg>`;
}
