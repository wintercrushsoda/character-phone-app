/** 기기 등록 표시를 담는 쿠키 이름 */
export const DEVICE_COOKIE = "cp_device";
/** 약 400일 (브라우저가 허락하는 가장 긴 기간) */
const MAX_AGE = 400 * 24 * 60 * 60;

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/**
 * 기기 토큰 쿠키. 화면 코드(JavaScript)가 읽을 수 없게(HttpOnly) 해서,
 * 혹시 화면에 나쁜 글이 끼어들어도 토큰을 훔쳐 가지 못한다.
 */
export function deviceCookie(token: string): string {
  return `${DEVICE_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearDeviceCookie(): string {
  return `${DEVICE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}
