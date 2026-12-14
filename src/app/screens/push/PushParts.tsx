import { askClosed, closeAsk, enablePush, usePushState } from "@app/push";
import { Icon } from "@app/ui";
import { useEffect, useRef, useState } from "react";
import { PUSH_COPY as T } from "./copy";
import "./push.css";

type SheetKind = "fix" | "ios" | null;

/**
 * 페어 편집의 먼저 톡 칸 밑 (시안 F1 장면 1·3). 상태마다 모양이 다르다:
 * 권하기 카드 · 아이폰 카드 · 초록 체크 한 줄 · 막힘 줄(누르면 푸는 법). 바로 쓰기·못 받는 브라우저는 없음.
 */
export function PushPairCard({ name }: { name: string }) {
  const state = usePushState();
  const [closed, setClosed] = useState(() => askClosed("pair"));
  const [sheet, setSheet] = useState<SheetKind>(null);
  let body: React.ReactNode = null;
  if (state === "default" && !closed)
    body = (
      <div className="pu-card">
        <div className="pu-card-head">
          <span className="pu-tile" aria-hidden="true">
            <Icon name="bell" size={18} stroke={1.8} />
          </span>
          <span className="pu-card-text">
            <span className="pu-card-title">{T.askTitle}</span>
            <span className="pu-card-body">{T.askBody(name)}</span>
          </span>
        </div>
        <div className="pu-actions">
          <button type="button" className="pu-main" onClick={() => void enablePush()}>
            {T.enable}
          </button>
          <button
            type="button"
            className="pu-soft"
            onClick={() => {
              closeAsk("pair");
              setClosed(true);
            }}
          >
            {T.later}
          </button>
        </div>
      </div>
    );
  else if (state === "ios")
    body = (
      <div className="pu-card">
        <div className="pu-card-head">
          <span className="pu-tile" aria-hidden="true">
            <Icon name="bell" size={18} stroke={1.8} />
          </span>
          <span className="pu-card-text">
            <span className="pu-card-title">{T.iosTitle}</span>
            <span className="pu-card-body">{T.iosBody}</span>
          </span>
        </div>
        <button type="button" className="pu-soft pu-wide" onClick={() => setSheet("ios")}>
          {T.iosHow}
        </button>
      </div>
    );
  else if (state === "granted")
    body = (
      <p className="pu-on">
        <Icon name="check" size={16} stroke={2.2} />
        {T.on}
      </p>
    );
  else if (state === "denied") body = <BlockedRow onOpen={() => setSheet("fix")} />;
  return (
    <>
      {body}
      {sheet && <StepsSheet kind={sheet} onClose={() => setSheet(null)} />}
    </>
  );
}

function BlockedRow({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="pu-blocked" onClick={onOpen}>
      <span className="pu-tile pu-tile--danger" aria-hidden="true">
        <Icon name="bell" size={18} stroke={1.8} />
      </span>
      <span className="pu-blocked-label">{T.blocked}</span>
      <span className="pu-fix">
        {T.fixHow}
        <Icon name="chevronRight" size={14} stroke={2.4} />
      </span>
    </button>
  );
}

/** 첫 먼저 톡이 온 대화방에서 한 번 더 권하기 (시안 F1 장면 4) */
export function PushChatCard({ name }: { name: string }) {
  const state = usePushState();
  const [closed, setClosed] = useState(() => askClosed("chat"));
  if (state !== "default" || closed) return null;
  return (
    <div className="pu-chat">
      <div className="pu-chat-head">
        <span className="pu-tile" aria-hidden="true">
          <Icon name="bell" size={18} stroke={1.8} />
        </span>
        <span>{T.chatAsk(name)}</span>
      </div>
      <div className="pu-actions">
        <button type="button" className="pu-main pu-small" onClick={() => void enablePush()}>
          {T.enable}
        </button>
        <button
          type="button"
          className="pu-soft pu-small"
          onClick={() => {
            closeAsk("chat");
            setClosed(true);
          }}
        >
          {T.chatNo}
        </button>
      </div>
    </div>
  );
}

/** 설정 › 알림 › 먼저 톡 알림 줄 (시안 F1 장면 5) */
export function PushSettingsRow() {
  const state = usePushState();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const press = () => {
    if (state === "default") void enablePush();
    else if (state === "denied") setSheet("fix");
    else if (state === "ios") setSheet("ios");
  };
  return (
    <>
      <span className="st-label">{T.settingsLabel}</span>
      <button type="button" className="pu-row" onClick={press}>
        <span className="pu-tile pu-tile--plain" aria-hidden="true">
          <Icon name="bell" size={18} stroke={1.8} />
        </span>
        <span className="pu-row-label">{T.settingsRow}</span>
        <span className="pu-row-value" data-state={state}>
          {T.values[state]}
          <Icon name="chevronRight" size={14} stroke={2.4} />
        </span>
      </button>
      {sheet && <StepsSheet kind={sheet} onClose={() => setSheet(null)} />}
    </>
  );
}

/** 막힘 푸는 법 · 아이폰 홈 화면에 추가하는 법 (아래 창, PC는 가운데 창) */
function StepsSheet({ kind, onClose }: { kind: "fix" | "ios"; onClose: () => void }) {
  const ok = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ok.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const fix = kind === "fix";
  const steps = fix ? T.fixSteps : T.iosSteps;
  return (
    <div className="pu-sheet-wrap">
      <button type="button" className="pu-scrim" aria-label={T.ok} onClick={onClose} />
      <div className="pu-sheet" role="dialog" aria-modal="true" aria-labelledby="pu-sheet-title">
        <span className="pu-handle" aria-hidden="true" />
        <p className="pu-sheet-title" id="pu-sheet-title">
          {fix ? T.fixTitle : T.iosSheetTitle}
        </p>
        <p className="pu-sheet-lead">{fix ? T.fixLead : T.iosSheetLead}</p>
        <ol className="pu-steps">
          {steps.map((t, i) => (
            <li key={t}>
              <span className="pu-step-n">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <button type="button" ref={ok} className="pu-main pu-wide pu-big" onClick={onClose}>
          {T.ok}
        </button>
      </div>
    </div>
  );
}
