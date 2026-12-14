/** 기기 연결 숫자는 6자리. 화면에는 "482 913"처럼 셋씩 끊어 보여 준다. */
export const JOIN_CODE_LENGTH = 6;
/** 연결 숫자가 살아 있는 시간 (5분) */
export const JOIN_CODE_TTL_MS = 5 * 60 * 1000;

/** 사람이 넣은 글에서 숫자만 남긴다. 6자리가 아니면 null */
export function normalizeJoinCode(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  return digits.length === JOIN_CODE_LENGTH ? digits : null;
}

export function formatJoinCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/** QR에 담는 주소. 숫자는 #뒤에 둬서 서버 기록에 남지 않게 한다. */
export function joinUrl(origin: string, code: string): string {
  return `${origin}/join/#${code}`;
}
