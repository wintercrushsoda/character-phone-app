/**
 * 바꾸는 요청(POST·DELETE)은 같은 주소의 화면에서 온 것만 받는다.
 * 다른 사이트가 몰래 요청을 보내는 것(CSRF)을 막는다. 쿠키의 SameSite=Strict와 두 겹이다.
 */
export function isSameOrigin(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("Origin");
  return origin !== null && origin === new URL(request.url).origin;
}
