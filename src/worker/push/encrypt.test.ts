import { describe, expect, it } from "vitest";
import { fromB64u, toB64u } from "./b64";
import { encryptPayload } from "./encrypt";

/** RFC 8291 부록 A의 예시 값 */
const V = {
  plaintext: "When I grow up, I want to be a watermelon",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  asPublic:
    "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  uaPublic:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

async function asKeys(): Promise<CryptoKeyPair> {
  const pub = fromB64u(V.asPublic);
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: toB64u(pub.slice(1, 33)),
    y: toB64u(pub.slice(33, 65)),
    d: V.asPrivate,
  };
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const publicKey = await crypto.subtle.importKey(
    "raw",
    pub,
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );
  return { privateKey, publicKey };
}

describe("encryptPayload (RFC 8291)", () => {
  it("RFC 예시 값과 똑같이 잠근다", async () => {
    const out = await encryptPayload(new TextEncoder().encode(V.plaintext), V.uaPublic, V.auth, {
      salt: fromB64u(V.salt),
      keys: await asKeys(),
    });
    expect(toB64u(out)).toBe(V.body);
  });
});

describe("vapidHeader · isPushEndpoint", () => {
  it("서명을 공개 열쇠로 확인할 수 있다", async () => {
    const { makeVapidKeys } = await import("./vapid");
    const { vapidHeader } = await import("./vapid");
    const keys = await makeVapidKeys();
    const h = await vapidHeader(
      keys,
      "https://fcm.googleapis.com/fcm/send/x",
      "https://a.example",
      0,
    );
    const m = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(h);
    expect(m?.[4]).toBe(keys.publicKey);
    const claims = JSON.parse(new TextDecoder().decode(fromB64u(m?.[2] ?? "")));
    expect(claims).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: 12 * 3600,
      sub: "https://a.example",
    });
    const pub = await crypto.subtle.importKey(
      "raw",
      fromB64u(keys.publicKey),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      pub,
      fromB64u(m?.[3] ?? ""),
      new TextEncoder().encode(`${m?.[1]}.${m?.[2]}`),
    );
    expect(ok).toBe(true);
  });

  it("푸시 회사 주소만 받는다", async () => {
    const { isPushEndpoint } = await import("./send");
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://evil.example/abc")).toBe(false);
    expect(isPushEndpoint("http://fcm.googleapis.com/x")).toBe(false);
  });
});
