import { updateGuide } from "@app/guide";
import { currentManifest, MANAGER_KEY, promptInstall, usePromptState } from "@app/install";
import { enablePush } from "@app/push";
import { useToast } from "@app/ui";
import { useEffect, useRef, useState } from "react";
import {
  AddHomeGlyph,
  BellGlyph,
  CheckGlyph,
  IOS_STEPS,
  NO_PROMPT,
  ShareGlyph,
} from "../../install";
import { GUIDE_COPY as C } from "../copy";
import type { GuideView } from "../useGuideView";

/**
 * ④ 알림·홈 화면: 카드 두 개. 카드 안 단추를 누르면 초록 체크 한 줄로 바뀐다.
 * 아이폰 Safari는 알림 카드를 숨기고, 홈 화면 카드에 "방법 크게 보기"(공유 → 홈 화면에 추가)를 둔다.
 * 바로 쓰기는 알림·설치가 없어서 안내 한 줄만.
 */
export function StepHome({ view: v }: { view: GuideView }) {
  const toast = useToast();
  const prompt = usePromptState(MANAGER_KEY, currentManifest());
  const [howTo, setHowTo] = useState(false);
  const homeDone = v.installed || v.guide.homeSaid;

  if (!v.pushCard && !v.homeCard) return <p className="gd-empty st-glass">{C.quickNote}</p>;

  const install = async () => {
    if (v.iphone) return setHowTo(true);
    if (prompt !== "ready") return toast(NO_PROMPT);
    await promptInstall(MANAGER_KEY);
  };

  return (
    <>
      {v.pushCard && (
        <div className="gd-card st-glass">
          <div className="gd-card-head">
            <span className="gd-card-icon" aria-hidden="true">
              <BellGlyph size={18} />
            </span>
            <span className="gd-card-text">
              <span className="gd-card-title">{C.pushTitle}</span>
              <span className="gd-card-body">{C.pushBody(v.name)}</span>
            </span>
          </div>
          {v.push === "granted" ? (
            <p className="gd-ok" role="status">
              <CheckGlyph />
              {C.pushDone}
            </p>
          ) : v.push === "denied" ? (
            <p className="gd-bad" role="status">
              {C.pushBlocked}
            </p>
          ) : (
            <button type="button" className="gd-card-button tap" onClick={() => void enablePush()}>
              {C.pushOn}
            </button>
          )}
        </div>
      )}
      {v.homeCard && (
        <div className="gd-card st-glass">
          <div className="gd-card-head">
            <span className="gd-card-icon" aria-hidden="true">
              <AddHomeGlyph size={18} />
            </span>
            <span className="gd-card-text">
              <span className="gd-card-title">{C.homeTitle}</span>
              <span className="gd-card-body">{v.iphone ? C.homeBodyIos : C.homeBody}</span>
            </span>
          </div>
          {homeDone ? (
            <p className="gd-ok" role="status">
              <CheckGlyph />
              {C.homeDone}
            </p>
          ) : (
            <button type="button" className="gd-card-button tap" onClick={() => void install()}>
              {v.iphone ? C.homeIos : C.homeOn}
            </button>
          )}
        </div>
      )}
      {howTo && (
        <IosHowTo
          onClose={() => setHowTo(false)}
          onAdded={() => {
            setHowTo(false);
            updateGuide((g) => ({ ...g, homeSaid: true }));
          }}
        />
      )}
    </>
  );
}

/** 아이폰 홈 화면에 추가하는 세 단계를 크게 (아래 창, PC는 가운데 창) */
function IosHowTo({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    first.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const S = IOS_STEPS;
  return (
    <div className="gd-sheet-wrap">
      <button type="button" className="gd-scrim" aria-label={C.close} onClick={onClose} />
      <div className="gd-sheet" role="dialog" aria-modal="true" aria-labelledby="gd-ios-title">
        <span className="gd-handle" aria-hidden="true" />
        <p className="gd-sheet-title" id="gd-ios-title">
          {C.iosSheetTitle}
        </p>
        <ol className="gd-ios">
          <li>
            <span className="gd-num">1</span>
            <span>
              {S.share[0]}
              <b>{S.share[1]}</b>
              {S.share[2]}
            </span>
            <span className="gd-ios-icon" aria-hidden="true">
              <ShareGlyph />
            </span>
          </li>
          <li>
            <span className="gd-num">2</span>
            <span>
              <b>{S.addHome[1]}</b>
              {S.addHome[2]}
            </span>
            <span className="gd-ios-icon" aria-hidden="true">
              <AddHomeGlyph size={16} />
            </span>
          </li>
          <li>
            <span className="gd-num">3</span>
            <span>
              {S.add[0]}
              <b>{S.add[1]}</b>
              {S.add[2]}
            </span>
          </li>
        </ol>
        <button type="button" ref={first} className="st-primary tap" onClick={onAdded}>
          {C.iosAdded}
        </button>
        <button type="button" className="st-later tap" onClick={onClose}>
          {C.close}
        </button>
      </div>
    </div>
  );
}
