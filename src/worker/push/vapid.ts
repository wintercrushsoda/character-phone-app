import { toB64u } from "./b64";

/** 서버가 처음 한 번 만들어 계정 저장소에 두는 푸시 서명 열쇠 (VAPID) */
export interface VapidKeys {
  /** 비밀 열쇠 (JWK). 서버 밖으로 나가지 않는다 */
  privateJwk: JsonWebKey;
  /** 공개 열쇠 (65바이트, base64url). 기기가 구독할 때 쓴다 */
  publicKey: string;
}

export async function makeVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  return {
    privateJwk: (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey,
    publicKey: toB64u((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer),
  };
}

const text = (v: object) => toB64u(new TextEncoder().encode(JSON.stringify(v)));

/**
 * 푸시 회사에 "이 서버가 보낸 것"임을 밝히는 서명 (VAPID, RFC 8292).
 * aud: 푸시 주소의 출처, sub: 이 앱 주소(연락처 대신).
 */
export async function vapidHeader(
  keys: VapidKeys,
  endpoint: string,
  sub: string,
  now: number,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "jwk",
    keys.privateJwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const body = `${text({ typ: "JWT", alg: "ES256" })}.${text({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 3600,
    sub,
  })}`;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(body),
  );
  return `vapid t=${body}.${toB64u(sig)}, k=${keys.publicKey}`;
}
