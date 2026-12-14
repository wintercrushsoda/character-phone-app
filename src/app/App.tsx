import "@app/theme";
import { AccountProvider } from "@app/state";
import { ToastProvider } from "@app/ui";
import { Routes } from "./routes";
import "./app.css";

export function App() {
  return (
    <ToastProvider>
      <AccountProvider>
        <Routes />
      </AccountProvider>
    </ToastProvider>
  );
}
