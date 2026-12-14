/**
 * 앱에서 정한 설치 비밀번호를 저장할 모양으로 바꾼다.
 * 원래 값은 저장하지 않고, 무작위 값(salt)을 섞어 여러 번 돌린 결과(PBKDF2)만 둔다.
 * 그래서 저장소가 새어 나가도 비밀번호를 바로 알 수 없고, 하나하나 맞춰 보기에도 오래 걸린다.
 */

/** Cloudflare Workers가 허락하는 최대 반복 횟수 */
const ROUNDS = 100_000;

export interface PasswordHash {
  v: 1;
  salt: string;
  hash: string;
}

const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array): Promise<string> {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ROUNDS },
    base,
    256,
  );
  return toB64(bits);
}

export async function hashPassword(password: string): Promise<PasswordHash> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { v: 1, salt: toB64(salt), hash: await derive(password, salt) };
}

/** 넣은 비밀번호가 저장된 모양과 맞는지. 걸리는 시간으로 힌트를 주지 않게 끝까지 비교한다 */
export async function checkPassword(password: string, saved: PasswordHash): Promise<boolean> {
  const got = await derive(password, fromB64(saved.salt));
  if (got.length !== saved.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ saved.hash.charCodeAt(i);
  return diff === 0;
}
