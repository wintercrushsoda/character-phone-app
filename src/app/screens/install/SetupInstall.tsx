import {
  currentManifest,
  MANAGER_KEY,
  platformInfo,
  promptInstall,
  useInstalled,
  usePromptState,
} from "@app/install";
import { enablePush, usePushState } from "@app/push";
import { Icon, useToast } from "@app/ui";
import { SETUP_INSTALL_COPY as C, NO_PROMPT, IOS_STEPS as S } from "./copy";
import { AddHomeGlyph, BellGlyph, CheckGlyph, ManagerGlyph, ShareGlyph, useCopy } from "./parts";

/**
 * 첫 설정 3단계: 설치 + 알림 (시안 E3, S-02·S-03). AI 키(E2) 다음.
 * 처음 설치하는 아이콘은 폰 관리 앱 "내 폰" (결정 0007). 폰마다 설치는 폰 관리 → 꾸미기에서 (E6).
 * 아이폰은 Safari 공유 → 홈 화면에 추가 그림 안내, 안드로이드는 설치 창 + 알림 켜기.
 */
export function SetupInstall({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { platform, notSafari } = platformInfo();
  return (
    <main className="st">
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="st-inner">
          <header className="st-head st-head--step">
            <button
              type="button"
              className="st-back glass-button tap"
              aria-label={C.back}
              onClick={onBack}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
            <span className="st-step">{C.step}</span>
          </header>
          {platform === "iphone" ? (
            <IPhone notSafari={notSafari} onDone={onDone} />
          ) : (
            <Android onDone={onDone} />
          )}
        </div>
      </div>
    </main>
  );
}

function Android({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const installed = useInstalled(MANAGER_KEY);
  const prompt = usePromptState(MANAGER_KEY, currentManifest());
  const push = usePushState();
  const install = async () => {
    if (prompt !== "ready") return toast(NO_PROMPT);
    await promptInstall(MANAGER_KEY);
  };
  return (
    <>
      <h1 className="st-title">{C.androidTitle}</h1>
      <p className="st-lead">{C.androidLead}</p>
      <div className="in-preview" role="img" aria-label={C.previewAria}>
        <span className="in-preview-app in-preview-app--dim" aria-hidden="true">
          <span className="in-preview-icon" />
          사진
        </span>
        <span className="in-preview-app" aria-hidden="true">
          <span className="in-preview-icon in-preview-icon--me">
            <ManagerGlyph />
          </span>
          내 폰
        </span>
        <span className="in-preview-app in-preview-app--dim" aria-hidden="true">
          <span className="in-preview-icon" />
          메모
        </span>
      </div>
      <p className="in-preview-cap">{C.preview}</p>

      <div className="in-rows">
        <Row
          icon={<AddHomeGlyph />}
          title={C.installRow}
          sub={C.installSub}
          done={installed}
          busy={prompt === "installing"}
          action={C.install}
          onAction={install}
        />
        <Row
          icon={<BellGlyph />}
          title={C.notiRow}
          sub={C.notiSub}
          done={push === "granted"}
          blocked={push === "denied" || push === "unsupported"}
          action={C.notiOn}
          onAction={() => void enablePush()}
        />
      </div>
      <div className="st-actions in-actions">
        <button type="button" className="st-later tap" onClick={onDone}>
          {C.later}
        </button>
        <button type="button" className="st-primary tap" onClick={onDone}>
          {C.start}
        </button>
      </div>
    </>
  );
}

function Row({
  icon,
  title,
  sub,
  done,
  busy = false,
  blocked = false,
  action,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  done: boolean;
  busy?: boolean;
  blocked?: boolean;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="in-row st-glass">
      <span className="in-row-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="in-row-text">
        <span className="in-row-title">{title}</span>
        <span className="in-row-sub">{sub}</span>
      </span>
      {done ? (
        <span className="in-done" role="status">
          <CheckGlyph />
          {C.done}
        </span>
      ) : blocked ? (
        <span className="in-row-value">{C.blocked}</span>
      ) : busy ? (
        <span className="in-busy" role="status">
          <span className="in-spin" aria-hidden="true" />
        </span>
      ) : (
        <button
          type="button"
          className="in-pill glass-button tap"
          onClick={onAction}
          aria-label={`${title} ${action}`}
        >
          {action}
        </button>
      )}
    </div>
  );
}

function IPhone({ notSafari, onDone }: { notSafari: boolean; onDone: () => void }) {
  const [copied, copy] = useCopy();
  return (
    <>
      {notSafari && (
        <div className="in-alert st-glass" role="alert">
          <span className="in-dot" aria-hidden="true" />
          <span className="in-alert-text">
            {C.notSafari}
            <br />
            <span className="in-dim">{C.notSafariSub}</span>
          </span>
          <button
            type="button"
            className="in-pill in-pill--sm glass-button tap"
            onClick={() => copy(`${location.origin}/`)}
          >
            {copied ? C.copied : C.copyAddress}
          </button>
        </div>
      )}
      <h1 className="st-title">{C.iosTitle}</h1>
      <p className="st-lead">{C.iosLead}</p>
      <ol className="in-steps">
        <li className="in-step st-glass">
          <span className="in-num">1</span>
          <span className="in-step-text">
            {S.share[0]}
            <b>{S.share[1]}</b>
            {S.share[2]}
          </span>
          <span className="in-shot in-shot--share" aria-hidden="true">
            <span className="in-shot-bar" />
            <span className="in-shot-share">
              <ShareGlyph />
            </span>
            <span className="in-shot-bar" />
          </span>
        </li>
        <li className="in-step st-glass">
          <span className="in-num">2</span>
          <span className="in-step-text">
            <b>{S.addHome[1]}</b>
            {S.addHome[2]}
          </span>
          <span className="in-shot in-shot--menu" aria-hidden="true">
            {S.addHomeShort}
            <AddHomeGlyph size={14} />
          </span>
        </li>
        <li className="in-step st-glass">
          <span className="in-num">3</span>
          <span className="in-step-text">
            {S.add[0]}
            <b>{S.add[1]}</b>
            {S.add[2]}
          </span>
          <span className="in-shot in-shot--add" aria-hidden="true">
            <span>{S.addShort}</span>
          </span>
        </li>
      </ol>
      <p className="in-note">
        <BellGlyph size={16} />
        <span>{C.iosNote}</span>
      </p>
      <div className="st-actions in-actions">
        <button type="button" className="st-primary tap" onClick={onDone}>
          {C.added}
        </button>
      </div>
    </>
  );
}
