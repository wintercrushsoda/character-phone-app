import { type ExportProgress, exportBackup } from "@app/backup";
import type { AccountData } from "@core/types";
import { useCallback, useEffect, useRef, useState } from "react";

export type ExportState =
  | { kind: "idle" }
  | { kind: "run"; text: "photos" | "file"; photos: number; pct: number }
  | { kind: "ok" };

/** 내보내기 진행 (시안 B1 장면 3). 사진 모으기를 0~90%, 파일 만들기를 90~100%로 본다 */
export function useExport(read: () => AccountData | null, onFail: () => void) {
  const [state, setState] = useState<ExportState>({ kind: "idle" });
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const start = useCallback(async () => {
    const data = read();
    if (!data || abort.current) return;
    const ctl = new AbortController();
    abort.current = ctl;
    setState({ kind: "run", text: "photos", photos: 0, pct: 0 });
    const onProgress = (p: ExportProgress) => {
      if (p.step === "photos")
        setState({
          kind: "run",
          text: "photos",
          photos: p.total,
          pct: Math.round((p.done / Math.max(1, p.total)) * 90),
        });
      else setState({ kind: "run", text: "file", photos: p.total, pct: 95 });
    };
    try {
      await exportBackup(data, { onProgress, signal: ctl.signal });
      setState({ kind: "ok" });
    } catch {
      setState({ kind: "idle" });
      if (!ctl.signal.aborted) onFail();
    } finally {
      abort.current = null;
    }
  }, [read, onFail]);

  const stop = useCallback(() => abort.current?.abort(), []);

  return { state, start, stop };
}

/** 폰 관리 알림의 "지금 백업": 백업 화면을 열자마자 내보내기를 시작한다 */
let startOnOpen = false;
export const exportOnOpen = () => {
  startOnOpen = true;
};
export const takeExportOnOpen = () => {
  const on = startOnOpen;
  startOnOpen = false;
  return on;
};
