import { Wallpaper } from "@app/shell";
import { phoneColorVars } from "@app/theme";
import { Icon, useToast } from "@app/ui";
import { formatClock, formatLongDate, weekday } from "@core/summary";
import {
  ACCENTS,
  accentName,
  CLOCKS,
  FILLS,
  GLASSES,
  type PhoneTheme,
  phoneThemeOf,
  SHAPES,
  themeChoice,
  themeVars,
} from "@core/themes";
import type { Phone } from "@core/types";
import { wallpaperOf } from "@core/wallpaper";
import { type CSSProperties, useState } from "react";
import { COPY as T } from "./copy";
import { Bar, Seg } from "./parts";

/**
 * 폰 테마 (시안 M1): 잠금화면·홈 화면 작은 미리 보기 → 포인트 색 → 위젯 재질 → 잠금화면 시계 → 앱 아이콘 모양·바탕.
 * 고르는 즉시 미리 보기가 바뀌고, 바뀐 것이 있을 때만 저장이 켜진다.
 */
export function ThemePhone({
  phone,
  now,
  onBack,
  onSave,
}: {
  phone: Phone;
  now: number;
  onBack: () => void;
  onSave: (theme: Phone["theme"]) => void;
}) {
  const toast = useToast();
  const saved = phoneThemeOf(phone);
  const [draft, setDraft] = useState<PhoneTheme>(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (patch: Partial<PhoneTheme>) => setDraft((d) => ({ ...d, ...patch }));
  const wall = wallpaperOf(phone);
  // 자동이면 배경 색 묶음의 soft를 써야 하므로, 폰 틀의 (저장된) 포인트 색 위에 배경 색을 다시 깐다
  const vars = (colors: Phone["colors"]) =>
    ({ ...phoneColorVars(colors), ...themeVars(draft) }) as CSSProperties;

  return (
    <div className="ps-sub">
      <Bar
        title={T.theme}
        onBack={onBack}
        save={{
          on: dirty,
          onSave: () => {
            onSave(themeChoice(draft));
            toast(T.themeSaved);
          },
        }}
      />
      <div className="ps-sub-body ps-pad">
        <div className="pt-previews">
          <span
            className="pt-mini scheme-dark"
            role="img"
            aria-label={T.lockPreview}
            style={vars(wall.lock.colors)}
          >
            <Wallpaper look={wall.lock} />
            <span className="pt-mini-date">{formatLongDate(now)}</span>
            <span className="pt-mini-clock num">{formatClock(now)}</span>
            <span className="pt-mini-widgets">
              <span className="pt-glass pt-glass--wide" />
              <span className="pt-glass pt-glass--dot" />
              <span className="pt-glass pt-glass--dot" />
            </span>
            <span className="pt-glass pt-glass--note" />
          </span>
          <span
            className="pt-mini scheme-dark"
            role="img"
            aria-label={T.homePreview}
            data-icon-fill={draft.fill}
            style={vars(wall.home.colors)}
          >
            <Wallpaper look={wall.home} />
            <span className="pt-mini-row">
              <span className="pt-photo" />
              <span className="pt-glass pt-today">
                <span className="pt-today-week">{weekday(now)}</span>
                <span className="pt-today-day num">{new Date(now).getDate()}</span>
              </span>
            </span>
            <span className="pt-icons">
              {(["clock", "calculator", "photo", "memo"] as const).map((n) => (
                <span key={n} className="pt-icon">
                  <Icon name={n} size={14} stroke={1.8} />
                </span>
              ))}
            </span>
            <span className="pt-dock">
              <span className="pt-icon" data-app="messenger" />
              <span className="pt-icon" />
              <span className="pt-icon" />
              <span className="pt-icon" />
            </span>
          </span>
        </div>

        <div className="pt-label">
          <span>{T.accent}</span>
          <span className="pt-label-aside">{accentName(draft)}</span>
        </div>
        <div className="pt-accents" role="radiogroup" aria-label={T.accent}>
          {ACCENTS.map((a) => (
            // biome-ignore lint/a11y/useSemanticElements: 색 동그라미를 고르는 단추
            <button
              key={a.id}
              type="button"
              role="radio"
              className="pt-accent tap"
              data-auto={a.id === "auto" || undefined}
              aria-checked={draft.accent === a.id}
              aria-label={T.accentLabel(a.label, a.id === "auto")}
              style={a.color ? { background: a.color } : undefined}
              onClick={() => set({ accent: a.id })}
            >
              {a.id === "auto" && <span aria-hidden="true">{a.label}</span>}
            </button>
          ))}
        </div>
        <p className="ps-hint">{T.accentHint}</p>

        <div className="pt-label">{T.glass}</div>
        <Seg
          label={T.glass}
          items={GLASSES}
          value={draft.glass}
          onPick={(glass) => set({ glass })}
        />
        <p className="ps-hint">{T.glassHint}</p>

        <div className="pt-label">{T.clock}</div>
        <div className="pt-clocks" role="radiogroup" aria-label={T.clockGroup}>
          {CLOCKS.map((c) => (
            // biome-ignore lint/a11y/useSemanticElements: 글꼴 견본 카드를 고르는 단추
            <button
              key={c.id}
              type="button"
              role="radio"
              className="pt-clock tap"
              aria-checked={draft.clock === c.id}
              aria-label={c.label}
              onClick={() => set({ clock: c.id })}
              style={themeVars({ ...draft, clock: c.id }) as CSSProperties}
            >
              <span className="pt-clock-time num" aria-hidden="true">
                {formatClock(now)}
              </span>
              <span className="pt-clock-name" aria-hidden="true">
                {c.label}
              </span>
            </button>
          ))}
        </div>

        <div className="pt-label">{T.shape}</div>
        <Seg
          label={T.shape}
          items={SHAPES}
          value={draft.shape}
          onPick={(shape) => set({ shape })}
        />
        <div className="pt-gap" />
        <Seg label={T.fill} items={FILLS} value={draft.fill} onPick={(fill) => set({ fill })} />
        <p className="ps-hint">{T.shapeHint}</p>
      </div>
    </div>
  );
}
