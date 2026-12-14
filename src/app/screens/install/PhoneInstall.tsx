import {
  currentManifest,
  isStandalone,
  markInstalled,
  platformInfo,
  promptInstall,
  useInstalled,
  usePromptState,
} from "@app/install";
import { usePushState } from "@app/push";
import { goBack, homeHref, navigate, phoneHref } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon, useToast } from "@app/ui";
import { firstLetter } from "@core/install";
import type { AccountData, Phone } from "@core/types";
import { type CSSProperties, useEffect } from "react";
import { PHONE_INSTALL_COPY as C, NO_PROMPT } from "./copy";
import {
  BellGlyph,
  CheckGlyph,
  DownloadGlyph,
  GridGlyph,
  PlusSquareGlyph,
  ShareGlyph,
  useCopy,
} from "./parts";

/**
 * 폰 하나를 홈 화면에 따로 설치 (시안 E6, S-01). 폰 관리 → 꾸미기 → 홈 화면에 설치.
 * 이 화면은 `/p/<폰>/install/`이라 머리에 그 폰의 설치 정보가 들어 있다 (app/install).
 * 폰 하나의 일이라 그 폰의 색을 바탕에 깐다.
 */
export function PhoneInstall({ data, phone }: { data: AccountData; phone: Phone }) {
  const { platform } = platformInfo();
  const ios = platform === "iphone";
  const installed = useInstalled(phone.id);
  const prompt = usePromptState(phone.id, currentManifest());
  const push = usePushState();
  const toast = useToast();
  const [copied, copy] = useCopy();
  const back = () => goBack(homeHref);
  const open = () => navigate(phoneHref(phone.id));

  // 아이폰이 홈 화면 아이콘을 이 주소로 열었으면 폰으로 바로 보낸다
  useEffect(() => {
    if (isStandalone()) navigate(phoneHref(phone.id), { replace: true });
  }, [phone.id]);

  const install = async () => {
    if (prompt !== "ready") return toast(NO_PROMPT);
    await promptInstall(phone.id);
  };
  const others = data.phones.filter((p) => p.id !== phone.id).slice(0, 2);
  const busy = prompt === "installing";

  return (
    <main className="in-phone" style={phoneColorVars(phone.colors) as CSSProperties}>
      <div className="in-phone-bg" aria-hidden="true">
        <span className="in-phone-blob in-phone-blob--1" />
        <span className="in-phone-blob in-phone-blob--2" />
      </div>
      <div className="in-phone-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="in-phone-inner">
          <header className="in-phone-head">
            <button
              type="button"
              className="st-back glass-button tap"
              aria-label={C.back}
              onClick={back}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
            <span className="in-phone-head-title">{C.head}</span>
            <span aria-hidden="true" className="in-phone-head-gap" />
          </header>
          <div className="in-phone-text">
            <h1 className="in-phone-title">{phone.name}</h1>
            <p className="in-phone-lead">{C.lead}</p>
          </div>

          <div
            className="in-home st-glass"
            role="img"
            aria-label={installed ? C.previewDone(phone.name) : C.previewWill(phone.name)}
          >
            <span className="in-home-app" aria-hidden="true">
              <span className="in-home-icon in-home-icon--glass">
                <GridGlyph />
              </span>
              <span className="in-home-name">{C.manager}</span>
            </span>
            {others.map((p) => (
              <span key={p.id} className="in-home-app" aria-hidden="true">
                <span
                  className="in-home-icon"
                  style={{ background: p.colors.c1, color: p.colors.soft }}
                >
                  {firstLetter(p.name)}
                </span>
                <span className="in-home-name">{p.name}</span>
              </span>
            ))}
            <span className="in-home-app" aria-hidden="true">
              <span
                className={`in-home-icon in-home-icon--me${installed ? " in-pop" : ""}`}
                data-ready={installed}
              >
                {firstLetter(phone.name)}
              </span>
              <span className="in-home-name in-home-name--me">{phone.name}</span>
            </span>
          </div>

          {ios ? (
            <>
              <div className="in-ios-note">
                <span>{C.iosOnly}</span>
                <button
                  type="button"
                  className="in-pill glass-button tap"
                  onClick={() => copy(location.href)}
                >
                  {copied ? C.copied : C.copyAddress}
                </button>
              </div>
              <ol className="in-card in-card--steps st-glass">
                <li className="in-line">
                  <span className="in-num in-num--strong">1</span>
                  <span className="in-line-text">{C.iosStep1}</span>
                  <ShareGlyph size={20} />
                </li>
                <li className="in-line">
                  <span className="in-num in-num--strong">2</span>
                  <span className="in-line-text">{C.iosStep2}</span>
                  <PlusSquareGlyph />
                </li>
                <li className="in-line">
                  <span className="in-num in-num--strong">3</span>
                  <span className="in-line-text">{C.iosStep3(phone.name)}</span>
                </li>
              </ol>
              <p className="in-phone-note">{C.iosNote}</p>
            </>
          ) : (
            <div className="in-card st-glass">
              <div className="in-line in-line--tall">
                <span className="in-row-icon in-row-icon--sm" aria-hidden="true">
                  <DownloadGlyph />
                </span>
                <span className="in-row-text">
                  <span className="in-row-title">{C.installRow}</span>
                  <span className="in-row-sub">{C.installSub}</span>
                </span>
                {installed ? (
                  <span className="in-done in-done--plain" role="status">
                    <CheckGlyph size={16} />
                    {C.done}
                  </span>
                ) : busy ? (
                  <span className="in-busy-text" role="status">
                    <span className="in-spin" aria-hidden="true" />
                    {C.installing}
                  </span>
                ) : (
                  <button type="button" className="in-solid tap" onClick={install}>
                    {C.install}
                  </button>
                )}
              </div>
              <div className="in-line in-line--tall">
                <span className="in-row-icon in-row-icon--sm" aria-hidden="true">
                  <BellGlyph size={20} />
                </span>
                <span className="in-row-text">
                  <span className="in-row-title">{C.notiRow}</span>
                  <span className="in-row-sub">{C.notiSub}</span>
                </span>
                <span className="in-state">
                  <span className="in-state-dot" data-on={push === "granted"} aria-hidden="true" />
                  {push === "granted"
                    ? C.notiState.on
                    : push === "denied"
                      ? C.notiState.blocked
                      : C.notiState.off}
                </span>
              </div>
            </div>
          )}

          <div className="in-phone-actions">
            {ios ? (
              installed ? (
                <button type="button" className="st-primary tap" onClick={open}>
                  {C.open(phone.name)}
                </button>
              ) : (
                <button
                  type="button"
                  className="st-primary tap"
                  onClick={() => markInstalled(phone.id)}
                >
                  {C.added}
                </button>
              )
            ) : (
              <button
                type="button"
                className="st-primary tap"
                aria-disabled={!installed}
                onClick={() => installed && open()}
              >
                {C.open(phone.name)}
              </button>
            )}
            <button type="button" className="st-later tap" onClick={back}>
              {C.later}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
