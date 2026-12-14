import { trapErrors, watchUpdates } from "@app/diag";
import {
  applyInstallHead,
  INSTALL_ENABLED,
  isStandalone,
  MANAGER_KEY,
  markInstalled,
  phoneIdOfPath,
  startOffline,
  targetOfPath,
  watchInstall,
} from "@app/install";
import { keepPushFresh, takeChatLink } from "@app/push";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("index.html에 #root가 없어요");

// 잡지 못한 오류를 진단 정보용으로 기억 (D-07)
trapErrors();
// 내 서버에 새 버전이 올라왔는지 가끔 확인 (D-08)
watchUpdates();

// 알림을 눌러 들어왔으면 그 대화방을 열 준비, 알림 구독은 조용히 새로 고침 (I-06)
takeChatLink();
keepPushFresh();

// 홈 화면 설치 (S-01·S-05): 주소에 맞는 설치 정보를 먼저 넣고, 설치 창을 붙잡고, 오프라인 준비
if (INSTALL_ENABLED) {
  const keyOfPage = () => phoneIdOfPath(location.pathname) ?? MANAGER_KEY;
  applyInstallHead(targetOfPath(location.pathname));
  watchInstall(keyOfPage);
  if (isStandalone()) markInstalled(keyOfPage());
  startOffline();
} else {
  // ① 바로 쓰기는 서버가 없어 설치 정보도 없다
  for (const el of document.head.querySelectorAll('link[rel="manifest"]')) el.remove();
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
