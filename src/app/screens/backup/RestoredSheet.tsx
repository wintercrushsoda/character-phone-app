import { takeRestoredFlag } from "@app/backup";
import { aiSettingsHref, navigate, useBackLayer } from "@app/state";
import { useEffect, useState } from "react";
import { BACKUP_COPY as C } from "./copy";
import { KeyIcon } from "./icons";

/**
 * 불러온 뒤 안내 (시안 B1 장면 6). 백업을 불러오고 새로 열린 폰 관리 화면에 한 번 뜬다.
 */
export function RestoredSheet() {
  const [open, setOpen] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: 화면을 처음 열 때 한 번만 본다
  useEffect(() => {
    if (takeRestoredFlag()) setOpen(true);
  }, []);
  useBackLayer(open, () => setOpen(false));
  if (!open) return null;
  return (
    <>
      <button
        type="button"
        className="bk-scrim"
        aria-label={C.later}
        onClick={() => setOpen(false)}
      />
      <div className="bk-sheet" role="dialog" aria-modal="true" aria-label={C.doneTitle}>
        <span className="bk-handle" aria-hidden="true" />
        <span className="bk-badge bk-badge--accent">
          <KeyIcon size={26} />
        </span>
        <h2 className="bk-sheet-title bk-sheet-title--icon">{C.doneTitle}</h2>
        <p className="bk-sheet-body">{C.doneBody}</p>
        <button
          type="button"
          className="bk-solid bk-wide tap"
          onClick={() => {
            setOpen(false);
            navigate(aiSettingsHref);
          }}
        >
          <KeyIcon />
          {C.addKey}
        </button>
        <button type="button" className="bk-text-btn tap" onClick={() => setOpen(false)}>
          {C.later}
        </button>
      </div>
    </>
  );
}
