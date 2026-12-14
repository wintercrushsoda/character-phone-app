import { browserName, buildReport, type DiagInfo } from "@core/diag";
import { detectPlatform } from "@core/install";
import { readLastError } from "./lastError";
import { APP_BUILT_AT, APP_VERSION } from "./version";

const QUICK = import.meta.env.MODE === "quick";

/** 서버가 살아 있는지 한 번 묻는다. 바로 쓰기는 서버가 없다 */
async function serverState(): Promise<DiagInfo["server"]> {
  if (QUICK) return { ok: true, label: "서버 없음 (바로 쓰기)" };
  try {
    const res = await fetch("/api/health", { cache: "no-store" });
    const body = (await res.json()) as { ok?: boolean };
    return body.ok
      ? { ok: true, label: "내 서버에 연결됨" }
      : { ok: false, label: `서버가 이상한 답을 줬어요 (${res.status})` };
  } catch {
    return { ok: false, label: "서버에 연결하지 못했어요" };
  }
}

/** 화면이 이미 아는 값. 나머지(버전·서버·기기·마지막 오류)는 여기서 모은다 */
export type DiagFromScreen = Pick<DiagInfo, "push" | "ai" | "counts" | "backupDays">;

/** 진단 글을 만든다. 키는 받지도 않고, 마지막에 한 번 더 가린다 */
export async function makeDiagnostics(fromScreen: DiagFromScreen): Promise<string> {
  const ua = navigator.userAgent;
  const touchMac = navigator.maxTouchPoints > 1;
  return buildReport({
    ...fromScreen,
    version: APP_VERSION,
    builtAt: APP_BUILT_AT,
    mode: QUICK ? "quick" : "server",
    server: await serverState(),
    online: navigator.onLine,
    device: { platform: detectPlatform(ua, touchMac).platform, browser: browserName(ua) },
    standalone: matchMedia("(display-mode: standalone)").matches,
    screen: { w: window.innerWidth, h: window.innerHeight },
    lastError: readLastError(),
    now: Date.now(),
  });
}

/** 글을 클립보드에 넣는다. 막혀 있으면 옛 방식으로 한 번 더 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}
