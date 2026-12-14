/**
 * AI 키를 저장소에 넣기 전에 잠그고(암호화), 쓸 때 연다.
 * 열쇠는 계정 저장소가 무작위로 만들어 둔 값(sealKey)에서 HKDF로 만든다.
 * 설치 비밀번호와 따로라서 비밀번호를 바꿔도 AI 키를 다시 넣지 않아도 된다.
 * 예전에는 설치 비밀번호(INSTALL_PASSWORD)로 잠갔다. 그렇게 잠근 키도 routes/ai.ts가 한 번 더 열어 본다.
 */

/** 저장소에 들어가는 잠근 모양. 원문은 어디에도 남지 않는다 */
export interface Sealed {
  v: 1;
  /** 열쇠 만들 때 섞는 무작위 값 (키마다 다르다) */
  salt: string;
  /** 암호화 시작 값 (매번 다르다) */
  iv: string;
  data: string;
}

const INFO = new TextEncoder().encode("character-phone ai-key v1");

const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s);
};
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFrom(
  secret: string,
  salt: Uint8Array,
  use: "encrypt" | "decrypt",
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info: INFO },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    [use],
  );
}

export async function seal(plain: string, secret: string): Promise<Sealed> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(secret, salt, "encrypt");
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plain),
  );
  return { v: 1, salt: toB64(salt), iv: toB64(iv), data: toB64(data) };
}

/** 열지 못하면(비밀번호가 바뀜, 모양이 틀림) null */
export async function unseal(sealed: Sealed, secret: string): Promise<string | null> {
  try {
    const key = await keyFrom(secret, fromB64(sealed.salt), "decrypt");
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(sealed.iv) },
      key,
      fromB64(sealed.data),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

/**
 * 잠근 AI 키를 연다. 지금은 서버가 만든 열쇠로 잠그고,
 * 그 전에 대시보드 비밀번호(INSTALL_PASSWORD)로 잠근 키도 계속 열 수 있게 한 번 더 해 본다.
 */
export async function openSealed(
  sealed: Sealed,
  sealKey: string,
  installPassword: string | undefined,
): Promise<string | null> {
  const opened = await unseal(sealed, sealKey);
  if (opened !== null || !installPassword) return opened;
  return unseal(sealed, installPassword);
}
