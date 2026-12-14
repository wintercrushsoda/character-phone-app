import "@app/theme";
import { ImportBanner } from "@app/screens";
import { BgPill } from "@app/shell";
import { AccountProvider, useRoute } from "@app/state";
import { ToastProvider } from "@app/ui";
import { Routes } from "./routes";
import "./app.css";

export function App() {
  return (
    <ToastProvider>
      <AccountProvider>
        <Routes />
        <OutsidePill />
        <ImportBanner />
      </AccountProvider>
    </ToastProvider>
  );
}

/** 폰 밖 화면의 진행 알약 (시안 I3·I4). 폰 안에서는 상태바 가운데에 작게 나온다 */
function OutsidePill() {
  const route = useRoute();
  if (route.name === "phone" || route.name === "phoneInstall") return null;
  return (
    <div className="bg-pill-outside">
      <BgPill />
    </div>
  );
}
