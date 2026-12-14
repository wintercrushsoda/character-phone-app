import {
  getLimitChoice,
  setLimitChoice,
  updateAiSettings,
  useAiKeys,
  useAiSettings,
} from "@app/ai";
import { useBackupStatus } from "@app/backup";
import { applyUpdate, checkForUpdate, copyText, makeDiagnostics, useUpdateReady } from "@app/diag";
import { usePushState } from "@app/push";
import { backupHref, navigate, useAccountData } from "@app/state";
import { setThemeMode } from "@app/theme";
import { Icon, useToast } from "@app/ui";
import { pickedModel, resetAiChoices } from "@core/ai";
import { DEFAULT_LIMIT_CHOICE } from "@core/budget";
import { useEffect, useRef, useState } from "react";
import { BACKUP_COPY } from "../backup";
import { ReopenGuideRow } from "../guide";
import { resetMenuLayouts } from "../phones";
import { COPY } from "./copy";

const T = COPY.manage;

/**
 * 관리 묶음 (설정 맨 아래, 그 밑은 이용 안내의 "정보" 묶음). 기존 설정 줄 모양 그대로:
 * 길잡이 다시 열기(W1·W2) ·  * 새 버전 확인(D-08, 버전 숫자는 정보 묶음 몫) · 진단 정보 복사(D-07) · 기본값으로 되돌리기(D-09, 한도 끄기와 같은 확인 창).
 */
export function ManageSettings() {
  const toast = useToast();
  const data = useAccountData();
  const ai = useAiSettings();
  const keys = useAiKeys();
  const push = usePushState();
  const backup = useBackupStatus(Date.now());
  const ready = useUpdateReady();
  const [checking, setChecking] = useState(false);
  const [asking, setAsking] = useState(false);

  const onVersion = async () => {
    if (ready) return applyUpdate();
    setChecking(true);
    const fresh = await checkForUpdate();
    setChecking(false);
    if (!fresh) toast(T.latest);
  };

  const onCopy = async () => {
    const text = await makeDiagnostics({
      push,
      ai: {
        provider: ai.provider,
        model: pickedModel(ai, ai.provider),
        keys: { claude: keys.claude.set, gemini: keys.gemini.set },
      },
      counts: {
        phones: data?.phones.length ?? 0,
        pairs: data?.pairs.length ?? 0,
        characters: data?.characters.length ?? 0,
        personas: data?.personas.length ?? 0,
      },
      backupDays: backup.days,
    });
    toast((await copyText(text)) ? T.copied : T.copyFailed);
  };

  const onReset = () => {
    setAsking(false);
    setThemeMode("auto");
    updateAiSettings(resetAiChoices);
    // 한도는 처음 값으로. 이미 같으면 서버에 다시 알리지 않는다
    const l = getLimitChoice();
    const d = DEFAULT_LIMIT_CHOICE;
    if (l.on !== d.on || l.perPair !== d.perPair || l.total !== d.total) setLimitChoice({ ...d });
    resetMenuLayouts();
    toast(T.done);
  };

  return (
    <>
      <span className="st-label">{T.title}</span>
      <div className="st-manage st-glass">
        {/* 백업(내보내기·불러오기). 폰 안 설정의 "백업은 앱 설정에서"가 가리키는 곳 */}
        <button type="button" className="st-manage-row" onClick={() => navigate(backupHref)}>
          <span className="st-tile" aria-hidden="true">
            <Icon name="export" size={18} stroke={1.8} />
          </span>
          <span className="st-row-label">{T.backup}</span>
          <span className="st-manage-value num" data-new={backup.over}>
            {backup.over && <span className="st-manage-dot" aria-hidden="true" />}
            {BACKUP_COPY.menuValue(backup.days)}
            <Icon name="chevronRight" size={14} stroke={2.4} />
          </span>
        </button>
        <ReopenGuideRow />
        <button type="button" className="st-manage-row" onClick={() => void onVersion()}>
          <span className="st-tile" aria-hidden="true">
            <Icon name="info" size={18} stroke={1.8} />
          </span>
          <span className="st-row-label">{ready ? T.newVersion : T.version}</span>
          <span className="st-manage-value num" data-new={ready}>
            {ready && <span className="st-manage-dot" aria-hidden="true" />}
            {ready ? null : checking ? T.checking : T.check}
            {ready ? (
              <span className="st-manage-go">
                {T.update}
                <Icon name="chevronRight" size={14} stroke={2.4} />
              </span>
            ) : (
              <Icon name="chevronRight" size={14} stroke={2.4} />
            )}
          </span>
        </button>
        <button type="button" className="st-manage-row" onClick={() => void onCopy()}>
          <span className="st-tile" aria-hidden="true">
            <Icon name="copy" size={18} stroke={1.8} />
          </span>
          <span className="st-row-label">{T.diag}</span>
          <span className="st-manage-value">
            {T.copy}
            <Icon name="chevronRight" size={14} stroke={2.4} />
          </span>
        </button>
        <button
          type="button"
          className="st-manage-row st-manage-row--danger"
          onClick={() => setAsking(true)}
        >
          <span className="st-tile" aria-hidden="true">
            <Icon name="refresh" size={18} stroke={1.8} />
          </span>
          <span className="st-row-label">{T.reset}</span>
        </button>
      </div>
      <p className="st-foot">{T.foot}</p>
      {asking && <AskReset onCancel={() => setAsking(false)} onReset={onReset} />}
    </>
  );
}

/** 되돌리기 확인 창 (가운데, 한도 끄기 확인 창과 같은 모양) */
function AskReset({ onCancel, onReset }: { onCancel: () => void; onReset: () => void }) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancel.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onCancel]);
  return (
    <div className="st-pop-wrap">
      <button type="button" className="st-pop-scrim" aria-label={T.cancel} onClick={onCancel} />
      <div
        className="st-pop"
        role="alertdialog"
        aria-labelledby="st-reset-title"
        aria-describedby="st-reset-body"
      >
        <div className="st-pop-text">
          <p id="st-reset-title">{T.askTitle}</p>
          <p id="st-reset-body">{T.askBody}</p>
        </div>
        <div className="st-pop-actions">
          <button type="button" ref={cancel} onClick={onCancel}>
            {T.cancel}
          </button>
          <button type="button" className="st-pop-danger" onClick={onReset}>
            {T.doReset}
          </button>
        </div>
      </div>
    </div>
  );
}
