/** 무작위 글자 (URL에 넣어도 되는 글자만). bytes 바이트만큼 뽑는다. */
export function randomToken(bytes = 32): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  let text = "";
  for (const b of buf) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 0~9 숫자 n자리. 치우침이 없게 250 이상은 버리고 다시 뽑는다. */
export function randomDigits(n: number): string {
  let out = "";
  while (out.length < n) {
    for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) {
      if (b < 250 && out.length < n) out += String(b % 10);
    }
  }
  return out;
}

/** SHA-256 해시를 16진수 글자로. 토큰은 이 해시로만 저장한다 (원래 값은 저장하지 않음). */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * 두 글자가 같은지, 걸리는 시간으로 힌트를 주지 않게 비교한다.
 * 길이가 달라도 일정하게 비교하려고 둘 다 해시한 뒤 끝까지 비교한다.
 */
export async function sameSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
