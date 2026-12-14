import { encryptPayload } from "./encrypt";
import { type VapidKeys, vapidHeader } from "./vapid";

/** 기기 하나의 푸시 구독 (브라우저가 준 값 + 이 앱 주소) */
export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
  /** 이 앱 주소 (예: https://my-phone.workers.dev). 서명의 sub와 알림을 누르면 열 주소에 쓴다 */
  origin: string;
  createdAt: number;
}

/** 알림 내용 (서비스 워커가 받아서 보여 준다) */
export interface PushMessage {
  title: string;
  body: string;
  /** 같은 대화방 알림은 하나로 묶는다 */
  tag: string;
  /** 누르면 열 주소 (앱 주소 기준 경로) */
  url: string;
}

/** 받아 주는 푸시 회사 주소만 (다른 곳으로 서버가 요청을 보내지 않게) */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/,
];

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

/**
 * 알림 하나를 보낸다. "gone"이면 그 구독은 더 쓸 수 없으니(앱 삭제·권한 끔) 지운다.
 */
export async function sendPush(
  sub: PushSubscriptionRecord,
  msg: PushMessage,
  keys: VapidKeys,
  now: number,
): Promise<"ok" | "gone" | "failed"> {
  if (!isPushEndpoint(sub.endpoint)) return "gone";
  try {
    const body = await encryptPayload(
      new TextEncoder().encode(JSON.stringify(msg)),
      sub.p256dh,
      sub.auth,
    );
    const res = await fetch(sub.endpoint, {
      method: "POST",
      headers: {
        Authorization: await vapidHeader(keys, sub.endpoint, sub.origin, now),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(24 * 3600),
        Urgency: "high",
      },
      body,
    });
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok ? "ok" : "failed";
  } catch {
    return "failed";
  }
}
