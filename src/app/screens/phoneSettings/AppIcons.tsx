import { addPhotos, pickImages, usePhotos, usePhotoUrl } from "@app/photos";
import { Wallpaper } from "@app/shell";
import { Icon, useToast } from "@app/ui";
import {
  appIconsOf,
  cleanIconText,
  ICON_APPS,
  ICON_GLYPHS,
  type IconAppId,
  type IconChoice,
  iconValue,
  parseIcon,
  TEXT_ICON_COLORS,
  TEXT_ICON_MAX,
} from "@core/phoneSettings";
import { newestFirst, type PhotoMeta } from "@core/photos";
import type { Phone } from "@core/types";
import { wallpaperOf } from "@core/wallpaper";
import { useState } from "react";
import { AppFace, faceProps, LineGlyph, useWallTone } from "../home";
import { COPY as T } from "./copy";
import { Bar, Seg } from "./parts";

type Icons = Partial<Record<IconAppId, string>>;
type Kind = "base" | IconChoice["kind"];

const KINDS = (["base", "photo", "glyph", "text"] as const).map((id) => ({
  id,
  label: T.kinds[id],
}));

const kindOf = (raw: string | undefined): Kind => parseIcon(raw)?.kind ?? "base";

/**
 * 앱 아이콘 (시안 L2 → A1): 홈 화면 미리 보기에서 앱을 고르고,
 * 아래 네 칸 [기본 · 사진 · 그림 · 글자]에서 고르면 미리 보기가 바로 바뀐다.
 * 모양·바탕은 폰 테마를, 밝기는 배경화면을 따른다. 바뀐 것이 있을 때만 저장이 켜진다.
 */
export function AppIcons({
  phone,
  now,
  onBack,
  onSave,
}: {
  phone: Phone;
  now: number;
  onBack: () => void;
  onSave: (icons: Icons) => void;
}) {
  const toast = useToast();
  const saved = appIconsOf(phone);
  const [draft, setDraft] = useState<Icons>(saved);
  const [sel, setSel] = useState<IconAppId>("calendar");
  const [kind, setKind] = useState<Kind>(kindOf(saved.calendar));
  const tone = useWallTone(wallpaperOf(phone).home);
  const photos = newestFirst(usePhotos(phone.id) ?? []);
  const dirty = ICON_APPS.some(({ id }) => (draft[id] ?? null) !== (saved[id] ?? null));
  const cur = parseIcon(draft[sel]);
  const selName = ICON_APPS.find((a) => a.id === sel)?.name ?? "";
  const set = (c: IconChoice | null) =>
    setDraft((d) => ({ ...d, [sel]: c ? iconValue(c) : undefined }));

  const choose = (app: IconAppId) => {
    setSel(app);
    setKind(kindOf(draft[app]));
  };
  const pickKind = (k: Kind) => {
    setKind(k);
    // 기본은 고르는 순간 원래 그림으로 돌아간다
    if (k === "base") set(null);
  };

  const otherAlbum = async () => {
    const [file] = await pickImages(false);
    if (!file) return;
    const [added] = await addPhotos(phone.id, [file]).catch(() => []);
    if (added) set({ kind: "photo", photoId: added.id });
    else toast(T.iconFailed);
  };

  const icon = (app: (typeof ICON_APPS)[number]) => {
    const raw = draft[app.id];
    const size = app.place === "home" ? 52 : 48;
    return (
      <button
        key={app.id}
        type="button"
        className="ps-ic tap"
        aria-label={T.iconLabel(app.name, T.kinds[kindOf(raw)], sel === app.id)}
        aria-pressed={sel === app.id}
        onClick={() => choose(app.id)}
      >
        <span
          className="ps-ic-face app-face"
          data-app={app.id}
          aria-hidden="true"
          {...faceProps(raw)}
        >
          <AppFace app={app.id} raw={raw} phoneId={phone.id} now={now} size={size} />
        </span>
        <span className="ps-ic-name" aria-hidden="true">
          {app.name}
        </span>
      </button>
    );
  };

  return (
    <div className="ps-sub">
      <Bar
        title={T.icons}
        onBack={onBack}
        save={{
          on: dirty,
          onSave: () => {
            onSave(draft);
            toast(T.iconsSaved);
          },
        }}
      />

      <div className="ps-sub-body ps-icons-body">
        <section className="ps-mini scheme-dark" data-wall={tone} aria-label={T.iconsPreview}>
          <Wallpaper look={wallpaperOf(phone).home} />
          <div className="ps-mini-row">{ICON_APPS.filter((a) => a.place === "home").map(icon)}</div>
          <div className="ps-mini-dock">
            {ICON_APPS.filter((a) => a.place === "dock").map(icon)}
          </div>
          <p className="ps-mini-now" aria-hidden="true">
            {T.iconsNow}
            <b>{selName}</b>
          </p>
        </section>

        <div className="ps-icons-kinds">
          <Seg label={T.iconKinds} items={KINDS} value={kind} onPick={pickKind} />
        </div>

        {kind === "base" && <p className="ps-hint ps-icons-hint">{T.iconBaseHint}</p>}

        {kind === "photo" && (
          <>
            {photos.length > 0 ? (
              <div className="ps-pics" role="listbox" aria-label={T.iconPics}>
                {photos.map((p, i) => (
                  <Pic
                    key={p.id}
                    phoneId={phone.id}
                    photo={p}
                    n={i + 1}
                    picked={cur?.kind === "photo" && cur.photoId === p.id}
                    onPick={() => set({ kind: "photo", photoId: p.id })}
                  />
                ))}
              </div>
            ) : (
              <p className="ps-hint ps-pics-empty">{T.iconNoPics}</p>
            )}
            <div className="ps-icons-actions">
              <button type="button" className="ps-pill tap" onClick={() => void otherAlbum()}>
                {T.otherAlbum}
              </button>
            </div>
            <p className="ps-hint ps-icons-hint">{T.iconsHint}</p>
          </>
        )}

        {kind === "glyph" && (
          <>
            <div className="ps-glyphs" role="radiogroup" aria-label={T.iconGlyphs}>
              {ICON_GLYPHS.map(([id, name, d]) => {
                const on = cur?.kind === "glyph" && cur.glyph === id;
                return (
                  // biome-ignore lint/a11y/useSemanticElements: 그림 단추에 radio 역할을 준다
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={name}
                    className="ps-glyph tap"
                    onClick={() => set({ kind: "glyph", glyph: id })}
                  >
                    <LineGlyph d={d} size={20} />
                  </button>
                );
              })}
            </div>
            <p className="ps-hint ps-icons-hint">{T.iconGlyphHint}</p>
          </>
        )}

        {kind === "text" && (
          <TextPanel
            key={sel}
            value={cur?.kind === "text" ? cur : null}
            quick={[...new Set([cleanIconText(phone.name).slice(0, 1), "♡", "☆"])].filter(Boolean)}
            onChange={set}
          />
        )}
      </div>
    </div>
  );
}

/** 글자 칸: 2글자까지 + 바탕 색 6개. 글자를 다 지우면 기본으로 */
function TextPanel({
  value,
  quick,
  onChange,
}: {
  value: { text: string; color: number } | null;
  quick: string[];
  onChange: (c: IconChoice | null) => void;
}) {
  const [text, setText] = useState(value?.text ?? "");
  const [color, setColor] = useState(value?.color ?? 0);
  const put = (t: string, c: number) => {
    const clean = cleanIconText(t);
    setText(clean);
    setColor(c);
    onChange(clean ? { kind: "text", text: clean, color: c } : null);
  };
  return (
    <div className="ps-text">
      <label className="ps-text-field">
        <input
          value={text}
          aria-label={T.iconText}
          placeholder={T.iconTextHolder}
          maxLength={TEXT_ICON_MAX * 4}
          onChange={(e) => put(e.target.value, color)}
        />
        <span className="ps-text-max">{T.iconTextMax}</span>
      </label>
      <div className="ps-text-colors" role="radiogroup" aria-label={T.iconColors}>
        {TEXT_ICON_COLORS.map((c, i) => (
          // biome-ignore lint/a11y/useSemanticElements: 색 동그라미에 radio 역할을 준다
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={color === i}
            aria-label={T.iconColor(i + 1)}
            className="ps-text-color tap"
            style={{ background: c }}
            onClick={() => put(text, i)}
          />
        ))}
      </div>
      <div className="ps-text-quick">
        {quick.map((q) => (
          <button key={q} type="button" className="ps-text-chip tap" onClick={() => put(q, color)}>
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

function Pic({
  phoneId,
  photo,
  n,
  picked,
  onPick,
}: {
  phoneId: string;
  photo: PhotoMeta;
  n: number;
  picked: boolean;
  onPick: () => void;
}) {
  const url = usePhotoUrl(phoneId, photo.id, "thumb");
  return (
    <button
      type="button"
      className="ps-pic tap"
      role="option"
      aria-selected={picked}
      aria-label={T.iconPic(n, picked)}
      onClick={onPick}
    >
      {url && <img src={url} alt="" draggable={false} />}
      {picked && (
        <span className="ps-pic-check" aria-hidden="true">
          <Icon name="check" size={13} stroke={2.6} />
        </span>
      )}
    </button>
  );
}
