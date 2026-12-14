/*
 * 서비스 워커: 먼저 톡 알림(I-06, 결정 0032)과 오프라인에서도 앱 열기(S-05).
 *
 * 옛 화면이 붙잡혀 새 버전이 안 보이는 문제를 막으려고 이렇게 나눈다.
 * - 화면 주소(페이지 이동): 늘 서버에 먼저 묻는다. 인터넷이 끊겼을 때만 저장해 둔 첫 화면을 쓴다.
 * - /assets/*: 빌드할 때마다 이름에 내용 지문이 붙어 바뀌지 않는다. 한 번 받으면 저장해 두고 그대로 쓴다.
 * - 아이콘·설치 정보: 서버에 먼저 묻고, 끊겼을 때만 저장본.
 * - /api/* (설치 정보 빼고)와 다른 사이트: 건드리지 않는다. 대화·키 같은 내용은 저장하지 않는다.
 * 이 파일을 고치면 CACHE 이름의 숫자를 올린다. 올리면 예전 저장본은 새 서비스 워커가 켜질 때 지운다.
 */
const CACHE = "cp-offline-v1";
/** 저장해 두는 /assets/ 파일 수의 한도. 넘으면 오래된 것부터 지운다 */
const MAX_ASSETS = 120;
/** 첫 화면 저장 자리. /index.html은 Cloudflare가 /로 돌려보내서(redirect) / 로 받는다 */
const SHELL = "/";

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      // 첫 화면 하나는 미리 받아 둔다. 실패해도(오프라인 설치 등) 서비스 워커는 올린다
      try {
        const cache = await caches.open(CACHE);
        const res = await fetch(SHELL, { cache: "no-cache" });
        if (res.ok) await cache.put(SHELL, res);
      } catch {}
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("cp-offline-") && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    if (url.pathname.startsWith("/api/")) return;
    e.respondWith(page(req));
    return;
  }
  if (url.pathname.startsWith("/assets/")) {
    e.respondWith(asset(req));
    return;
  }
  if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/api/install/")) {
    e.respondWith(fresh(req));
  }
});

/** 화면: 서버 먼저. 받은 화면은 다음 오프라인을 위해 첫 화면 자리에 저장 */
async function page(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    // 화면 주소는 모두 같은 index.html을 돌려준다 (single-page-application)
    if (res.ok && !res.redirected && (res.headers.get("content-type") || "").includes("text/html"))
      await cache.put(SHELL, res.clone());
    return res;
  } catch (err) {
    const saved = await cache.match(SHELL);
    if (saved) return saved;
    throw err;
  }
}

/** 지문이 붙은 파일: 저장본이 있으면 그대로 */
async function asset(req) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(req);
  if (saved) return saved;
  const res = await fetch(req);
  if (res.ok) {
    await cache.put(req, res.clone());
    await trim(cache);
  }
  return res;
}

/** 서버 먼저, 끊겼을 때만 저장본 */
async function fresh(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch (err) {
    const saved = await cache.match(req);
    if (saved) return saved;
    throw err;
  }
}

async function trim(cache) {
  const assets = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith("/assets/"));
  // 저장한 순서대로 나온다. 앞쪽(오래된 것)부터 지운다
  for (const r of assets.slice(0, Math.max(0, assets.length - MAX_ASSETS))) await cache.delete(r);
}

/** 서버가 보낸 먼저 톡 알림: { title, body, tag, url } */
self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = {};
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "캐릭터 폰", {
      body: d.body || "",
      tag: d.tag || undefined,
      renotify: Boolean(d.tag),
      data: { url: d.url || "/" },
    }),
  );
});

/** 알림을 누르면 그 대화방으로. 열려 있는 창이 있으면 그 창을 쓴다 */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin)
    .href;
  e.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (new URL(w.url).origin !== self.location.origin) continue;
        try {
          const moved = await w.navigate(url);
          return (moved || w).focus();
        } catch {
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
