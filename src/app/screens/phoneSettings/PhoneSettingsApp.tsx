import { Presence, StatusBar, usePresence, Wallpaper } from "@app/shell";
import {
  aiSettingsHref,
  appReturnOf,
  homeHref,
  navigate,
  openAppNext,
  phonePairsHref,
  phoneWallpaperHref,
  useBackLayer,
} from "@app/state";
import { Icon, useToast } from "@app/ui";
import {
  AUTO_LOCK_CHOICES,
  appIconsOf,
  autoLockLabel,
  PHONE_NAME_MAX,
  settingsOf,
} from "@core/phoneSettings";
import { formatClock } from "@core/summary";
import { accentName, CHAT_PRESETS, chatThemeOf, phoneThemeOf } from "@core/themes";
import type { Phone } from "@core/types";
import { lookName, wallpaperOf } from "@core/wallpaper";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { PasscodeSetup } from "../passcode";
import { DeletePhoneSheet, markPhoneDeleted, TrashIcon, takeRenameAsk } from "../phones";
import { AppIcons } from "./AppIcons";
import { COPY as T } from "./copy";
import { ThemeChat } from "./ThemeChat";
import { ThemePhone } from "./ThemePhone";
import "./phoneSettings.css";

type View = "main" | "auto" | "pass" | "icons" | "theme" | "chat";

/**
 * 폰 설정 (시안 L1). 이 폰 카드 → 화면 · 잠금 · 알림 · 메신저 묶음.
 * 자동 잠금은 옆으로 넘어가는 목록, 이름은 아래에서 올라오는 창, 잠금 암호는 암호 정하기 화면(D4).
 * 배경화면·담긴 페어는 폰 밖 화면으로 가고, 돌아오면 잠금을 푼 뒤 이 앱이 다시 열린다.
 */
export function PhoneSettingsApp({
  phone,
  now,
  battery,
  savePhone,
}: {
  phone: Phone;
  now: number;
  battery: number | null;
  savePhone: (phone: Phone) => void;
}) {
  const toast = useToast();
  const [view, setView] = useState<View>("main");
  // 옆 화면(자동 잠금 · 테마 · 채팅방 테마 · 앱 아이콘)은 뒤로 가는 동안(340ms) 남겨 둔다 (시안 M3)
  const [sub, subLeaving] = usePresence(view === "main" || view === "pass" ? null : view, 340);
  // 폰 목록 카드 메뉴의 "이름 바꾸기"로 들어왔으면 이름 창을 바로 연다
  const [sheet, setSheet] = useState<{ name: string } | null>(() =>
    takeRenameAsk(phone.id) ? { name: phone.name } : null,
  );
  // 이 폰 지우기 창 (시안 X1·X2)
  const [deleting, setDeleting] = useState(false);
  // 뒤로 가기: 이름 창 → 닫기, 옆 화면 → 첫 화면으로
  useBackLayer(view !== "main", () => setView("main"));
  useBackLayer(sheet !== null, () => setSheet(null));
  useBackLayer(deleting, () => setDeleting(false));
  const prefs = settingsOf(phone);
  const wall = wallpaperOf(phone);
  const sameWall = lookName(wall.lock) === lookName(wall.home);

  /** Esc: 이름 창 → 닫기, 자동 잠금 목록 → 첫 화면 */
  const onEsc = useRef<() => void>(() => {});
  onEsc.current = () => {
    if (deleting) return; // 지우기 창이 스스로 닫는다
    if (sheet) setSheet(null);
    else if (view !== "main" && view !== "pass") setView("main");
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) onEsc.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const save = (patch: Partial<Phone>) => savePhone({ ...phone, ...patch });
  const goOut = (to: string) => {
    // 앱 설정에서 이 폰 설정을 열었으면 "앱 설정"은 새로 쌓지 않고 그 화면으로 돌아간다
    if (appReturnOf(phone.id) === to) {
      history.back();
      return;
    }
    openAppNext(phone.id, "settings");
    navigate(to);
  };

  if (view === "pass") {
    return (
      <PasscodeSetup
        now={now}
        battery={battery}
        onSave={(code) => save({ passcode: code })}
        onClose={() => setView("main")}
      />
    );
  }

  const name = sheet?.name.trim() ?? "";
  const nameOk = !!name && name !== phone.name;
  const saveName = () => {
    if (!nameOk) return;
    save({ name });
    setSheet(null);
    toast(T.renamed);
  };

  return (
    <div className="ps" data-view={view}>
      <StatusBar now={now} battery={battery} />

      <div
        className="ps-main mo-under"
        inert={view !== "main" || sheet !== null || deleting}
        data-covered={!!sub && !subLeaving}
      >
        <div className="ps-head">
          <h1 className="ps-h1">{T.title}</h1>
          {/* 폰 안 = 이 폰만 (시안 S4) */}
          <span className="ps-scope">{T.scope(phone.name)}</span>
        </div>
        <div className="ps-scroll">
          <button
            type="button"
            className="ps-phone glass-widget"
            aria-label={T.phoneLabel(phone.name)}
            onClick={() => setSheet({ name: phone.name })}
          >
            <span className="ps-thumb scheme-dark" aria-hidden="true">
              <Wallpaper look={wall.lock} />
              <span className="ps-thumb-time num">{formatClock(now)}</span>
            </span>
            <span className="ps-phone-text">
              <span className="ps-phone-name">{phone.name}</span>
              <span className="ps-phone-sub">{T.rename}</span>
            </span>
            <Chevron />
          </button>

          <Group title={T.groups.screen}>
            <Row
              icon={<WallIcon />}
              label={T.wallpaper}
              value={sameWall ? lookName(wall.home) : T.wallpaperSplit}
              onClick={() => goOut(phoneWallpaperHref(phone.id))}
            />
            <Row
              icon={<GridIcon />}
              label={T.icons}
              value={T.iconsValue(Object.keys(appIconsOf(phone)).length)}
              onClick={() => setView("icons")}
            />
            <Row
              icon={<PaletteIcon />}
              label={T.theme}
              value={accentName(phoneThemeOf(phone))}
              onClick={() => setView("theme")}
            />
            <Row
              icon={<BubbleIcon />}
              label={T.chatTheme}
              value={chatThemeName(phone)}
              onClick={() => setView("chat")}
            />
          </Group>

          <Group title={T.groups.lock}>
            <Row
              icon={<Icon name="lock" size={18} stroke={1.7} />}
              label={T.passcode}
              value={phone.passcode ? T.passcodeOn : T.passcodeOff}
              onClick={() => setView("pass")}
            />
            <Row
              icon={<TimerIcon />}
              label={T.autoLock}
              value={autoLockLabel(prefs.autoLock)}
              onClick={() => setView("auto")}
            />
          </Group>

          <Group title={T.groups.notify} hint={T.notifyHint}>
            <Switch
              icon={<BannerIcon />}
              label={T.banner}
              on={prefs.banner}
              onClick={() => save({ banner: !prefs.banner })}
            />
            <Switch
              icon={<SoundIcon />}
              label={T.sound}
              on={prefs.sound}
              onClick={() => save({ sound: !prefs.sound })}
            />
          </Group>

          <Group title={T.groups.messenger} hint={T.pairsHint}>
            <Row
              icon={<Icon name="pairs" size={18} stroke={1.7} />}
              label={T.pairs}
              value={String(phone.pairIds.length)}
              onClick={() => goOut(phonePairsHref(phone.id))}
            />
          </Group>

          {/* AI·사용량·백업은 폰 밖 앱 설정 (시안 S4). 아래에 두어 몰입을 덜 깬다 */}
          <button type="button" className="ps-out" onClick={() => goOut(aiSettingsHref)}>
            <span className="ps-icon" aria-hidden="true">
              <OutIcon />
            </span>
            <span className="ps-out-text">
              <span>{T.toApp}</span>
              <span className="ps-out-sub">{T.toAppSub}</span>
            </span>
            <Chevron />
          </button>

          {/* 이 폰 지우기: 앱 설정 줄과 떨어뜨려 따로 둔다 (시안 X1·X2) */}
          <button type="button" className="ps-delete" onClick={() => setDeleting(true)}>
            <span className="ps-icon ps-delete-icon" aria-hidden="true">
              <TrashIcon size={18} />
            </span>
            <span className="ps-delete-label">{T.deletePhone}</span>
          </button>
          <p className="ps-delete-note">{T.deleteNote}</p>
        </div>
      </div>

      {/* 옆 화면: 오른쪽에서 밀려 들어온다 */}
      {sub && (
        <div className="ps-push mo-push" data-leaving={subLeaving || undefined} inert={subLeaving}>
          {sub === "auto" && (
            <div className="ps-auto">
              <div className="ps-bar">
                <button
                  type="button"
                  className="ps-round glass-button tap"
                  aria-label={T.back}
                  onClick={() => setView("main")}
                >
                  <Icon name="chevronLeft" size={22} stroke={1.9} />
                </button>
                <span className="ps-bar-title">{T.autoLock}</span>
                <span className="ps-round-gap" aria-hidden="true" />
              </div>
              <div className="ps-auto-body">
                <div
                  className="ps-card glass-widget"
                  role="radiogroup"
                  aria-label={T.autoLockGroup}
                >
                  {AUTO_LOCK_CHOICES.map(([min, label]) => (
                    // biome-ignore lint/a11y/useSemanticElements: 줄 전체를 누르는 목록이라 버튼에 radio 역할을 준다
                    <button
                      key={min}
                      type="button"
                      className="ps-row"
                      role="radio"
                      aria-checked={prefs.autoLock === min}
                      onClick={() => save({ autoLock: min })}
                    >
                      <span className="ps-row-label">{label}</span>
                      {prefs.autoLock === min && (
                        <span className="ps-check" aria-hidden="true">
                          <Icon name="check" size={20} stroke={2.2} />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <p className="ps-hint">{T.autoLockHint}</p>
              </div>
            </div>
          )}

          {sub === "theme" && (
            <ThemePhone
              phone={phone}
              now={now}
              onBack={() => setView("main")}
              onSave={(theme) => save({ theme })}
            />
          )}
          {sub === "chat" && (
            <ThemeChat
              phone={phone}
              now={now}
              onBack={() => setView("main")}
              onSave={(chatTheme) => save({ chatTheme })}
            />
          )}
          {sub === "icons" && (
            <AppIcons
              phone={phone}
              now={now}
              onBack={() => setView("main")}
              onSave={(appIcons) => save({ appIcons })}
            />
          )}
        </div>
      )}

      <Presence value={sheet}>
        {(sheet) => (
          <>
            <div className="ps-dim mo-scrim" aria-hidden="true" onClick={() => setSheet(null)} />
            <div
              className="ps-sheet mo-sheet glass-dark"
              role="dialog"
              aria-modal="true"
              aria-label={T.sheetLabel}
            >
              <p className="ps-sheet-title">{T.sheetTitle}</p>
              <label className="ps-field">
                <span>{T.nameField}</span>
                <input
                  maxLength={PHONE_NAME_MAX}
                  value={sheet.name}
                  // biome-ignore lint/a11y/noAutofocus: 창을 열면 바로 고치도록
                  autoFocus
                  onChange={(e) => setSheet({ ...sheet, name: e.target.value })}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && saveName()}
                />
              </label>
              <p className="ps-field-hint">{T.nameHint}</p>
              <div className="ps-sheet-actions">
                <button
                  type="button"
                  className="ps-pill tap"
                  data-main={nameOk || undefined}
                  disabled={!nameOk}
                  onClick={saveName}
                >
                  {T.save}
                </button>
                <button type="button" className="ps-pill tap" onClick={() => setSheet(null)}>
                  {T.cancel}
                </button>
              </div>
            </div>
          </>
        )}
      </Presence>

      {deleting && (
        <DeletePhoneSheet
          phone={phone}
          inPhone
          onClose={() => setDeleting(false)}
          onDeleted={(text, at) => {
            // 폰 목록으로 나가 옆 폰을 가운데에 두고 알약을 띄운다.
            // 주소 바꾸기(replace)는 지우기 창이 쌓은 뒤로 가기 칸을 거두며 지운 폰 주소로 되돌아가서, 새 칸으로 옮긴다
            markPhoneDeleted(at, text);
            navigate(homeHref);
          }}
        />
      )}
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="ps-group" aria-label={title}>
      <h2 className="ps-group-title">{title}</h2>
      <div className="ps-card glass-widget">{children}</div>
      {hint && <p className="ps-hint">{hint}</p>}
    </section>
  );
}

function Row({
  icon,
  label,
  value,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="ps-row" aria-label={`${label}, ${value}`} onClick={onClick}>
      <span className="ps-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="ps-row-label">{label}</span>
      <span className="ps-row-value">{value}</span>
      <Chevron />
    </button>
  );
}

function Switch({
  icon,
  label,
  on,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="ps-row" role="switch" aria-checked={on} onClick={onClick}>
      <span className="ps-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="ps-row-label">{label}</span>
      <span className="ps-switch" data-on={on} aria-hidden="true" />
    </button>
  );
}

function Chevron() {
  return (
    <span className="ps-chev" aria-hidden="true">
      <Icon name="chevronRight" size={16} stroke={2} />
    </span>
  );
}

/** 이 앱에서만 쓰는 작은 그림 (시안 L1) */
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function WallIcon() {
  return (
    <Svg>
      <rect x="6" y="2.5" width="12" height="19" rx="3" />
      <path d="M6.5 15.5l3.5-3.5 3 3 1.5-1.5 3 3" />
    </Svg>
  );
}

/** 채팅방 테마 줄에 보일 이름 */
function chatThemeName(phone: Phone): string {
  const v = chatThemeOf(phone);
  if (v.pick === "mine") return T.mine;
  const imp = v.imported.find((x) => x.id === v.pick);
  if (imp) return imp.name;
  return CHAT_PRESETS.find((p) => p.id === v.pick)?.label ?? "";
}

function PaletteIcon() {
  return (
    <Svg>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.5-1-2.6 0-1 .8-1.7 1.8-1.7h2a3.9 3.9 0 0 0 3.9-3.9C20.5 6.7 16.7 3.5 12 3.5z" />
      <circle cx="7.8" cy="11" r="1" />
      <circle cx="10.5" cy="7.5" r="1" />
      <circle cx="14.8" cy="7.8" r="1" />
    </Svg>
  );
}

function BubbleIcon() {
  return (
    <Svg>
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8.5L6 20.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
    </Svg>
  );
}

function GridIcon() {
  return (
    <Svg>
      <rect x="4" y="4" width="7" height="7" rx="2" />
      <rect x="13" y="4" width="7" height="7" rx="2" />
      <rect x="4" y="13" width="7" height="7" rx="2" />
      <rect x="13" y="13" width="7" height="7" rx="2" />
    </Svg>
  );
}

function TimerIcon() {
  return (
    <Svg>
      <circle cx="12" cy="13" r="7.5" />
      <path d="M12 9.5V13l2.5 1.5M9.5 2.5h5" />
    </Svg>
  );
}

function BannerIcon() {
  return (
    <Svg>
      <rect x="3.5" y="4" width="17" height="7" rx="3" />
      <path d="M6 15.5h12M8 19.5h8" />
    </Svg>
  );
}

function SoundIcon() {
  return (
    <Svg>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />
    </Svg>
  );
}

/** 밖으로 나가는 화살표 (시안 S4) */
function OutIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 5h5v5M19 5l-8 8" />
      <path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />
    </svg>
  );
}
