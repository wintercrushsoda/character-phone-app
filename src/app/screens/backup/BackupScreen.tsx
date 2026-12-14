import {
  applyBackup,
  BACKUP_MODE,
  type PickResult,
  pickBackup,
  useBackupStatus,
} from "@app/backup";
import { homeHref, useBackupStore, useNow } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon, useToast } from "@app/ui";
import type { BackupFile } from "@core/backup";
import { useCallback, useEffect, useState } from "react";
import { BACKUP_COPY as C } from "./copy";
import { ImportSheet, type ImportSheetState } from "./ImportSheet";
import { ImportIcon } from "./icons";
import { takeExportOnOpen, useExport } from "./useExport";

/**
 * 백업 (시안 B1·B2, D-04·D-06). 폰 관리 → 메뉴 → 백업.
 * 마지막 백업 카드 → 파일로 내보내기(진행 막대 · 그만두기) → 파일 불러오기 → 안내.
 * 불러오기는 지금 데이터를 모두 바꾼다 (합치지 않는다). AI 키·설치 비밀번호는 백업에 없다.
 */
export function BackupScreen({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const now = useNow();
  const status = useBackupStatus(now);
  const store = useBackupStore();
  const onFail = useCallback(() => toast(C.exportFailed), [toast]);
  const exp = useExport(store.getSnapshot, onFail);
  const [sheet, setSheet] = useState<ImportSheetState | null>(null);
  const [file, setFile] = useState<BackupFile | null>(null);
  const [busy, setBusy] = useState(false);
  const running = exp.state.kind === "run";
  const colors = store.getSnapshot()?.phones[0]?.colors;

  // 알림의 "지금 백업"으로 들어왔으면 바로 시작한다
  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 열 때 한 번만
  useEffect(() => {
    if (takeExportOnOpen()) void exp.start();
  }, []);

  const show = (res: PickResult) => {
    if (!res) return;
    if (res.ok) {
      setFile(res.file);
      setSheet({ kind: "confirm", summary: res.summary });
    } else {
      setFile(null);
      setSheet({ kind: "error", reason: res.reason });
    }
  };
  const pick = async () => show(await pickBackup());
  const close = () => {
    setSheet(null);
    setFile(null);
  };

  const replace = async () => {
    if (!file || busy) return;
    setBusy(true);
    try {
      await applyBackup(file, store.replaceAll);
      // 사진 주소 기억을 비우려고 폰 관리 화면을 새로 연다. 거기서 "불러오기를 마쳤어요" 창이 뜬다.
      // 열린 창의 뒤로 가기 칸까지 이 주소로 바꿔서, 새로 연 뒤 옛 칸으로 되돌아가지 않게 한다
      // (주소만 바꾸고 화면은 그대로 둔 채 새로 열어야 안내 표시를 새 화면이 받는다)
      history.replaceState(null, "", new URL(homeHref, location.href).href);
      location.reload();
    } catch {
      setBusy(false);
      close();
      toast(C.replaceFailed);
    }
  };

  const last = status.lastBackupAt;
  const fresh = last !== null && now - last < 60_000;
  const ageTag = status.days !== null && !fresh ? C.ageTag(status.days) : null;

  return (
    <main className="st bk" data-big style={colors ? phoneColorVars(colors) : undefined}>
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="st-inner bk-inner">
          <header className="st-head">
            <button
              type="button"
              className="st-back glass-button tap"
              aria-label={C.back}
              onClick={onBack}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
          </header>
          <h1 className="st-title">{C.title}</h1>

          <section className="bk-card st-glass" aria-label={C.last}>
            <div className="bk-card-top">
              <span className="bk-card-icon" data-fresh={fresh} data-over={status.over}>
                <Icon name={fresh ? "check" : "export"} size={22} stroke={1.9} />
              </span>
              <span className="bk-card-text">
                <span className="bk-card-label">{C.last}</span>
                <span className="bk-card-when">{last === null ? C.never : C.when(last, now)}</span>
              </span>
              {ageTag && (
                <span className="bk-age" data-over={status.over}>
                  {ageTag}
                </span>
              )}
            </div>
            {status.last && <p className="bk-card-counts">{C.counts(status.last)}</p>}
          </section>

          {exp.state.kind === "run" ? (
            <>
              <div className="bk-progress" role="status">
                <span
                  className="bk-progress-fill"
                  aria-hidden="true"
                  style={{ width: `${exp.state.pct}%` }}
                />
                <span className="bk-progress-text">
                  {exp.state.text === "photos" && exp.state.photos > 0
                    ? C.photosRunning(exp.state.photos)
                    : C.fileRunning}
                </span>
                <span className="bk-progress-pct num">{exp.state.pct}%</span>
              </div>
              <button type="button" className="bk-text-btn tap" onClick={exp.stop}>
                {C.stop}
              </button>
            </>
          ) : exp.state.kind === "ok" ? (
            <div className="bk-saved" role="status">
              <Icon name="check" size={22} stroke={2.2} />
              <span>
                <b>{C.saved}</b>
                <span>{C.savedWhere}</span>
              </span>
            </div>
          ) : (
            <button type="button" className="bk-main tap" onClick={() => void exp.start()}>
              <Icon name="export" size={20} stroke={2} />
              {C.export}
            </button>
          )}
          <button
            type="button"
            className="bk-pill tap"
            disabled={running}
            onClick={() => void pick()}
          >
            <ImportIcon />
            {C.import}
          </button>
          <p className="bk-note">{C.note}</p>

          {BACKUP_MODE === "local" && (
            <>
              <span className="st-label bk-move-label">{C.moveLabel}</span>
              <p className="bk-move st-glass">
                {C.moveBody[0]}
                <b>{C.moveBody[1]}</b>
                {C.moveBody[2]}
              </p>
            </>
          )}
        </div>
      </div>
      {sheet && (
        <ImportSheet
          sheet={sheet}
          busy={busy}
          onClose={close}
          onReplace={() => void replace()}
          onExportFirst={() => {
            close();
            void exp.start();
          }}
          onPickOther={() => {
            close();
            void pick();
          }}
        />
      )}
    </main>
  );
}
