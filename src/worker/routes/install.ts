import {
  buildManifest,
  cleanColor,
  iconSvg,
  MANAGER_BG,
  MANAGER_FG,
  targetFromQuery,
} from "@core/install";

/**
 * 홈 화면 설치 정보 (S-01). 로그인 없이 받는다: 브라우저가 설치 정보를 가지러 올 때 쿠키를 안 보낼 수 있고,
 * 주소에 담아 보낸 이름·색을 그대로 돌려줄 뿐 저장소의 내용은 읽지 않는다.
 */
export function handleInstall(request: Request): Response | null {
  const url = new URL(request.url);
  if (request.method !== "GET" && request.method !== "HEAD") return null;

  if (url.pathname === "/api/install/manifest") {
    return new Response(JSON.stringify(buildManifest(targetFromQuery(url.searchParams))), {
      headers: {
        "Content-Type": "application/manifest+json; charset=utf-8",
        // 이름·색이 주소에 다 들어 있어 주소가 같으면 내용도 같다
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  if (url.pathname === "/api/install/icon.svg") {
    const q = url.searchParams;
    const letter = q.get("letter");
    const svg = iconSvg(
      cleanColor(q.get("bg"), MANAGER_BG),
      cleanColor(q.get("fg"), MANAGER_FG),
      letter ? Array.from(letter).slice(0, 8).join("") : null,
    );
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=604800",
        // 그림 안에서 스크립트가 돌지 않게
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  return null;
}
