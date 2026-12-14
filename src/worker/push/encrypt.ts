import { concat, fromB64u } from "./b64";

const enc = new TextEncoder();
/** 한 덩어리 크기 (보내는 글은 짧아서 한 덩어리면 된다) */
const RECORD_SIZE = 4096;

async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bytes: number,
) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8),
  );
}

/** 테스트에서 정해진 값으로 바꿔 끼우는 것 (평소에는 매번 새로 만든다) */
export interface EncryptFixed {
  salt: Uint8Array<ArrayBuffer>;
  keys: CryptoKeyPair;
}

/**
 * 웹 푸시 본문 암호화 (RFC 8291, aes128gcm). 받는 기기의 공개키(p256dh)와 비밀값(auth)으로
 * 이 알림만을 위한 열쇠를 만들어 잠근다. 푸시 회사(구글·애플 등)는 내용을 볼 수 없다.
 */
export async function encryptPayload(
  payload: Uint8Array<ArrayBuffer>,
  p256dh: string,
  auth: string,
  fixed?: EncryptFixed,
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = fromB64u(p256dh);
  const authSecret = fromB64u(auth);
  const keys =
    fixed?.keys ??
    ((await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair);
  const asPublic = new Uint8Array(
    (await crypto.subtle.exportKey("raw", keys.publicKey)) as ArrayBuffer,
  );
  const uaKey = await crypto.subtle.importKey(
    "raw",
    uaPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      // 표준 이름은 public (Cloudflare 타입 파일만 $public으로 적혀 있다)
      { name: "ECDH", public: uaKey } as unknown as SubtleCryptoDeriveKeyAlgorithm,
      keys.privateKey,
      256,
    ),
  );
  const keyInfo = concat(enc.encode("WebPush: info\0"), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, shared, keyInfo, 32);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // 마지막 덩어리 표시(2)를 붙인다. 채움(padding)은 쓰지 않는다
  const plain = concat(payload, new Uint8Array([2]));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plain),
  );
  const header = new Uint8Array(16 + 4 + 1);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = asPublic.length;
  return concat(header, asPublic, sealed);
}
