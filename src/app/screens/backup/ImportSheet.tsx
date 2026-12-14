import { useBackLayer } from "@app/state";
import type { BackupSummary, ParseFail } from "@core/backup";
import { backupWhen, BACKUP_COPY as C } from "./copy";
import { BadFileIcon, WarnIcon } from "./icons";

export type ImportSheetState =
  | { kind: "confirm"; summary: BackupSummary }
  | { kind: "error"; reason: ParseFail | "too-big" };

/**
 * 불러오기 확인 · 잘못된 파일 (시안 B1 장면 4·5). 모바일은 아래 창, PC(900px~)는 가운데 창.
 */
export function ImportSheet({
  sheet,
  busy,
  onClose,
  onReplace,
  onExportFirst,
  onPickOther,
}: {
  sheet: ImportSheetState;
  busy: boolean;
  onClose: () => void;
  onReplace: () => void;
  onExportFirst: () => void;
  onPickOther: () => void;
}) {
  useBackLayer(true, () => !busy && onClose());
  const title = sheet.kind === "confirm" ? C.confirmTitle : C.errorTitle;
  return (
    <>
      <button
        type="button"
        className="bk-scrim"
        aria-label={C.close}
        onClick={() => !busy && onClose()}
      />
      <div className="bk-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <span className="bk-handle" aria-hidden="true" />
        {sheet.kind === "confirm" ? (
          <>
            <h2 className="bk-sheet-title">{title}</h2>
            <div className="bk-sum">
              <div className="bk-sum-when">
                <span>{C.backedUpAt}</span>
                <b>{backupWhen(sheet.summary.createdAt)}</b>
              </div>
              <div className="bk-cells">
                {C.cells(sheet.summary).map(([n, label]) => (
                  <span key={label} className="bk-cell">
                    <b className="num">{n}</b>
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="bk-warn">
              <span className="bk-warn-icon">
                <WarnIcon />
              </span>
              <span>
                <b>{C.warnStrong}</b>
                {C.warnRest}
              </span>
            </div>
            <button
              type="button"
              className="bk-text-btn bk-text-btn--accent tap"
              disabled={busy}
              onClick={onExportFirst}
            >
              {C.exportFirst}
            </button>
            <div className="bk-two">
              <button type="button" className="bk-soft tap" disabled={busy} onClick={onClose}>
                {C.cancel}
              </button>
              <button
                type="button"
                className="bk-danger tap"
                aria-busy={busy}
                disabled={busy}
                onClick={onReplace}
              >
                {busy ? C.replacing : C.replace}
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="bk-badge bk-badge--danger">
              <BadFileIcon />
            </span>
            <h2 className="bk-sheet-title bk-sheet-title--icon">{title}</h2>
            <p className="bk-sheet-body">{sheet.reason === "too-new" ? C.tooNew : C.errorBody}</p>
            <div className="bk-two bk-two--gap">
              <button type="button" className="bk-soft tap" onClick={onClose}>
                {C.close}
              </button>
              <button type="button" className="bk-solid tap" onClick={onPickOther}>
                {C.otherFile}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
