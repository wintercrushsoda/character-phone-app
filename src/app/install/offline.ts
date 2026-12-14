import { INSTALL_ENABLED } from "./head";

/**
 * 오프라인에서도 앱 열기 (S-05). 서비스 워커(`public/sw.js`)를 올린다.
 * 알림 구독(`app/push`)도 같은 서비스 워커를 쓴다. 개발 서버(vite dev)에서는 올리지 않는다:
 * 파일이 계속 바뀌어서 붙잡아 두면 헷갈린다.
 */
export function startOffline() {
  if (!INSTALL_ENABLED || import.meta.env.DEV || !("serviceWorker" in navigator)) return;
  const go = () => void navigator.serviceWorker.register("/sw.js").catch(() => {});
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
}
