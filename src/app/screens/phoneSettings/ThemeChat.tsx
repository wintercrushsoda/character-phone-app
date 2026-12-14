import { pickImages, useCommonImage, usePhotos, usePhotoTrials, usePhotoUrl } from "@app/photos";
import { ChatPhoto, Wallpaper } from "@app/shell";
import { importKtheme, isApkTheme, kakaoAttrs, kakaoVars } from "@app/theme";
import { Icon, useToast } from "@app/ui";
import { newestFirst } from "@core/photos";
import { formatClock, formatLongDate } from "@core/summary";
import {
  CHAT_PRESETS,
  type ChatPhotoView,
  type ChatThemeView,
  chatChoice,
  chatColorsOf,
  chatThemeOf,
  chatVars,
  IMPORTED_MAX,
  isLight,
  kakaoLookOf,
  MINE_BGS,
  MINE_MES,
  MINE_OTHERS,
  PHOTO_DIM_DEFAULT,
  PHOTO_DIM_MAX,
  RADIUS_MAX,
  RADIUS_MIN,
} from "@core/themes";
import type { ChatColors, Phone } from "@core/types";
import { wallpaperOf } from "@core/wallpaper";
import { type CSSProperties, useState } from "react";
import { COPY as T } from "./copy";
import { Bar } from "./parts";

/** 기기의 파일 고르기 창에서 한 개 고른다. 고르지 않으면 null */
function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}

/**
 * 채팅방 테마 (시안 M2): 채팅 미리 보기 → 테마 격자(기본 4개 + 불러온 테마 + 내 테마)
 * → 내 테마를 고르면 색 고르기와 둥글기 → 배경 사진(시안 M4: 없음 · 폰 배경화면과 같게 · 사진 고르기,
 * 어둡게 · 흐림) → 테마 파일(.ktheme) 불러오기. 이 폰의 모든 대화방에 같이 쓴다.
 */
export function ThemeChat({
  phone,
  now,
  onBack,
  onSave,
}: {
  phone: Phone;
  now: number;
  onBack: () => void;
  onSave: (chatTheme: Phone["chatTheme"]) => void;
}) {
  const toast = useToast();
  const saved = chatThemeOf(phone);
  const [draft, setDraft] = useState<ChatThemeView>(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const wall = wallpaperOf(phone).home;
  const colors = chatColorsOf(draft);
  // 카카오톡 테마 파일에서 불러온 그림 모양 (미리 보기에도 말풍선·바탕 그림)
  const kakao = kakaoLookOf(draft);
  const kakaoBg = useCommonImage(kakao?.bgImageId);
  const setMine = (patch: Partial<ChatColors>) =>
    setDraft((d) => ({ ...d, mine: { ...d.mine, ...patch } }));
  const photos = newestFirst(usePhotos(phone.id) ?? []);
  // 다른 앨범에서 넣어 본 사진: 저장할 때 쓴 것만 남는다
  const trials = usePhotoTrials(phone.id);
  const photo = draft.photo;
  const setPhoto = (patch: Partial<ChatPhotoView> | null) =>
    setDraft((d) => ({
      ...d,
      photo:
        patch === null
          ? null
          : {
              from: "wall",
              id: null,
              dim: PHOTO_DIM_DEFAULT,
              blur: 0,
              ...d.photo,
              ...patch,
            },
    }));
  // 사진 고르기로 바꾸면 고른 사진이 없을 때 맨 앞(가장 최근) 사진부터
  const [picking, setPicking] = useState(photo?.from === "photo");
  const pickMode = (mode: "none" | "wall" | "photo") => {
    setPicking(mode === "photo");
    if (mode === "none") return setPhoto(null);
    if (mode === "wall") return setPhoto({ from: "wall", id: null });
    const id = photo?.from === "photo" ? photo.id : (photos[0]?.id ?? null);
    if (id) setPhoto({ from: "photo", id });
  };
  const mode = picking ? "photo" : (photo?.from ?? "none");
  const otherAlbum = async () => {
    const [file] = await pickImages(false);
    if (!file) return;
    const added = await trials.add(file);
    if (!added) return toast(T.chatPhotoFailed);
    setPicking(true);
    setPhoto({ from: "photo", id: added.id });
  };

  const tiles = [
    ...CHAT_PRESETS.map((p) => ({ id: p.id, label: p.label, colors: p.colors, imported: false })),
    ...draft.imported.map((x) => ({
      id: x.id,
      label: T.imported(x.name),
      colors: x as ChatColors,
      imported: true,
    })),
    { id: "mine", label: T.mine, colors: draft.mine, imported: false },
  ];
  const label = tiles.find((t) => t.id === draft.pick)?.label ?? "";

  const importFile = async () => {
    if (draft.imported.length >= IMPORTED_MAX) {
      toast(T.importFull);
      return;
    }
    const file = await pickFile(".ktheme,.apk,application/zip");
    if (!file) return;
    if (isApkTheme(file.name)) {
      toast(T.importApk);
      return;
    }
    const theme = await importKtheme(file, file.name);
    if (!theme) {
      toast(T.importFailed);
      return;
    }
    setDraft((d) => ({ ...d, imported: [...d.imported, theme], pick: theme.id }));
    toast(T.importDone);
  };

  return (
    <div className="ps-sub">
      <Bar
        title={T.chatTheme}
        onBack={onBack}
        save={{
          on: dirty,
          onSave: () => {
            onSave(chatChoice(draft));
            // 넣어 보기만 하고 안 쓴 사진은 사진첩에 남기지 않는다
            trials.settle(draft.photo?.from === "photo" && draft.photo.id ? [draft.photo.id] : []);
            toast(T.chatSaved);
          },
        }}
      />
      <div className="ps-sub-body ps-pad">
        <div
          className="tc-preview chat-theme"
          role="img"
          aria-label={T.chatPreview(label)}
          data-look={photo ? "dark" : colors ? (isLight(colors.bg) ? "light" : "dark") : undefined}
          {...kakaoAttrs(kakao, kakaoBg)}
          style={{ ...(chatVars(colors, !!photo) as CSSProperties), ...kakaoVars(kakao, kakaoBg) }}
        >
          {!colors && !photo && <Wallpaper look={wall} />}
          {photo && <ChatPhoto phone={phone} photo={photo} />}
          <span className="tc-day">{formatLongDate(now)}</span>
          <span className="tc-row">
            <span className="tc-face" aria-hidden="true" />
            <span className="tc-col">
              <span className="tc-bubble">{T.sampleOther1}</span>
              <span className="tc-bubble">{T.sampleOther2}</span>
            </span>
          </span>
          <span className="tc-row tc-row--me">
            <span className="tc-time num">{formatClock(now)}</span>
            <span className="tc-bubble tc-bubble--me">{T.sampleMe}</span>
          </span>
          <span className="tc-input">{T.sampleInput}</span>
        </div>

        <div className="pt-label">
          <span>{T.chatThemes}</span>
          <span className="pt-label-aside">{T.chatScope}</span>
        </div>
        <div className="tc-grid" role="radiogroup" aria-label={T.chatThemes}>
          {tiles.map((t) => (
            <span key={t.id} className="tc-cell">
              {/* biome-ignore lint/a11y/useSemanticElements: 테마 견본 카드를 고르는 단추 */}
              <button
                type="button"
                role="radio"
                className="tc-tile tap"
                aria-checked={draft.pick === t.id}
                data-ink={t.colors && isLight(t.colors.bg) ? "dark" : "light"}
                style={
                  (t.colors
                    ? chatVars(t.colors)
                    : { "--chat-me-bg": "var(--accent)" }) as CSSProperties
                }
                onClick={() => setDraft((d) => ({ ...d, pick: t.id }))}
              >
                {!t.colors && <Wallpaper look={wall} />}
                <span className="tc-tile-bubbles" aria-hidden="true">
                  <span className="tc-tile-other" />
                  <span className="tc-tile-me" />
                </span>
                <span className="tc-tile-name">{t.label}</span>
              </button>
              {t.imported && (
                <button
                  type="button"
                  className="tc-remove tap"
                  aria-label={T.removeImported(t.label)}
                  onClick={() => {
                    setDraft((d) => ({
                      ...d,
                      imported: d.imported.filter((x) => x.id !== t.id),
                      pick: d.pick === t.id ? "base" : d.pick,
                    }));
                    toast(T.removed);
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              )}
            </span>
          ))}
        </div>

        {draft.pick === "mine" && (
          <>
            <div className="ps-card glass-widget tc-mine">
              <Swatches
                title={T.mineBg}
                group={T.mineBgColor}
                list={MINE_BGS}
                value={draft.mine.bg}
                onPick={(bg) => setMine({ bg })}
              />
              <Swatches
                title={T.mineMe}
                group={T.mineMeColor}
                list={MINE_MES}
                value={draft.mine.me}
                onPick={(me) => setMine({ me })}
              />
              <Swatches
                title={T.mineOther}
                group={T.mineOtherColor}
                list={MINE_OTHERS}
                value={draft.mine.other}
                onPick={(other) => setMine({ other })}
              />
              <label className="tc-mine-row">
                <span className="tc-mine-title">
                  <span>{T.radius}</span>
                  <span className="num">{draft.mine.radius}</span>
                </span>
                <input
                  className="ps-range"
                  type="range"
                  min={RADIUS_MIN}
                  max={RADIUS_MAX}
                  step={2}
                  value={draft.mine.radius}
                  aria-label={T.radius}
                  onChange={(e) => setMine({ radius: Number(e.target.value) })}
                />
              </label>
            </div>
            <p className="ps-hint">{T.mineHint}</p>
          </>
        )}

        {/* 배경 사진 (M4) */}
        <div className="pt-label">
          <span>{T.chatPhoto}</span>
          <span className="pt-label-aside">{T.chatScope}</span>
        </div>
        <div className="ps-card glass-widget">
          <div role="radiogroup" aria-label={T.chatPhoto}>
            {T.chatPhotoModes.map(([id, label]) => (
              // biome-ignore lint/a11y/useSemanticElements: 줄 전체를 누르는 고르기라 버튼에 radio 역할을 준다
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={mode === id}
                className="tc-mode"
                onClick={() => pickMode(id)}
              >
                <span>{label}</span>
                <span className="tc-radio" data-on={mode === id} aria-hidden="true" />
              </button>
            ))}
          </div>
          {mode === "photo" && (
            <div className="tc-photos" role="listbox" aria-label={T.chatPhotoAlbum}>
              <button
                type="button"
                className="tc-photo tc-photo--add tap"
                aria-label={T.otherAlbum}
                onClick={() => void otherAlbum()}
              >
                <span className="tc-photo-plus" aria-hidden="true">
                  <Icon name="plus" size={15} stroke={2.4} />
                </span>
              </button>
              {photos.map((p, i) => {
                const on = photo?.from === "photo" && photo.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={on}
                    aria-label={T.chatPhotoOf(i + 1, on)}
                    className="tc-photo tap"
                    onClick={() => setPhoto({ from: "photo", id: p.id })}
                  >
                    <Thumb phoneId={phone.id} id={p.id} />
                    {on && (
                      <span className="tc-photo-check" aria-hidden="true">
                        <Icon name="check" size={11} stroke={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {photo && (
            <div className="tc-photo-sliders">
              <label className="tc-mine-row">
                <span className="tc-mine-title">
                  <span>{T.chatDim}</span>
                  <span className="num">{T.chatDimText(photo.dim)}</span>
                </span>
                <input
                  className="ps-range"
                  type="range"
                  min={0}
                  max={PHOTO_DIM_MAX}
                  step={5}
                  value={photo.dim}
                  aria-label={T.chatDimLabel}
                  onChange={(e) => setPhoto({ dim: Number(e.target.value) })}
                />
              </label>
              <label className="tc-mine-row">
                <span className="tc-mine-title">
                  <span>{T.chatBlur}</span>
                  <span className="num">{T.chatBlurText(photo.blur)}</span>
                </span>
                <input
                  className="ps-range"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={photo.blur}
                  aria-label={T.chatBlurLabel}
                  onChange={(e) => setPhoto({ blur: Number(e.target.value) })}
                />
              </label>
            </div>
          )}
        </div>
        <p className="ps-hint">
          {photo ? T.chatPhotoHint : mode === "photo" ? T.chatPhotoEmpty : T.chatPhotoNone}
        </p>

        <button
          type="button"
          className="tc-import glass-dock tap"
          onClick={() => void importFile()}
        >
          <Icon name="install" size={18} stroke={1.9} />
          {T.importFile}
        </button>
        <p className="ps-hint">{T.importHint}</p>
      </div>
    </div>
  );
}

function Swatches({
  title,
  group,
  list,
  value,
  onPick,
}: {
  title: string;
  group: string;
  list: readonly string[];
  value: string;
  onPick: (color: string) => void;
}) {
  return (
    <div className="tc-mine-row">
      <span className="tc-mine-title">{title}</span>
      <div className="tc-swatches" role="radiogroup" aria-label={group}>
        {list.map((c, i) => (
          // biome-ignore lint/a11y/useSemanticElements: 색 동그라미를 고르는 단추
          <button
            key={c}
            type="button"
            role="radio"
            className="tc-swatch tap"
            aria-checked={value === c}
            aria-label={T.swatch(group, i + 1)}
            style={{ background: c }}
            onClick={() => onPick(c)}
          />
        ))}
      </div>
    </div>
  );
}

/** 사진첩 작은 그림 한 장 */
function Thumb({ phoneId, id }: { phoneId: string; id: string }) {
  const url = usePhotoUrl(phoneId, id, "thumb");
  return url ? <img className="tc-photo-img" src={url} alt="" draggable={false} /> : null;
}
