import { addPhotos, pickImages, usePhotos, usePhotoUrl } from "@app/photos";
import { Wallpaper } from "@app/shell";
import { Icon, useToast } from "@app/ui";
import { appIconsOf, ICON_APPS, type IconAppId } from "@core/phoneSettings";
import { newestFirst, type PhotoMeta } from "@core/photos";
import type { Phone } from "@core/types";
import { wallpaperOf } from "@core/wallpaper";
import { useState } from "react";
import { AppGlyph, IconPhoto } from "../home";
import { COPY as T } from "./copy";
import { Bar } from "./parts";

type Icons = Partial<Record<IconAppId, string>>;

/**
 * 앱 아이콘 (시안 L2): 홈 화면 미리 보기에서 앱을 고르고, 아래 이 폰 사진첩에서 사진을 고르면 바로 바뀐다.
 * 사진은 가운데를 네모로 잘라 쓰고 앱 이름은 그대로. 바뀐 것이 있을 때만 저장이 켜진다.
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
  const photos = newestFirst(usePhotos(phone.id) ?? []);
  const dirty = ICON_APPS.some(({ id }) => (draft[id] ?? null) !== (saved[id] ?? null));
  const cur = draft[sel];
  const selName = ICON_APPS.find((a) => a.id === sel)?.name ?? "";
  const pick = (photo: string | undefined) => setDraft((d) => ({ ...d, [sel]: photo }));

  const otherAlbum = async () => {
    const [file] = await pickImages(false);
    if (!file) return;
    const [added] = await addPhotos(phone.id, [file]).catch(() => []);
    if (added) pick(added.id);
    else toast(T.iconFailed);
  };

  const icon = (app: (typeof ICON_APPS)[number]) => {
    const photo = draft[app.id];
    return (
      <button
        key={app.id}
        type="button"
        className="ps-ic tap"
        aria-label={T.iconLabel(app.name, !!photo, sel === app.id)}
        aria-pressed={sel === app.id}
        onClick={() => setSel(app.id)}
      >
        <span className="ps-ic-face" data-app={app.id} aria-hidden="true">
          <AppGlyph app={app.id} now={now} size={app.place === "home" ? 26 : 24} />
          <IconPhoto phoneId={phone.id} photoId={photo} />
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
        <section className="ps-mini scheme-dark" aria-label={T.iconsPreview}>
          <Wallpaper look={wallpaperOf(phone).home} />
          <div className="ps-mini-row">{ICON_APPS.filter((a) => a.place === "home").map(icon)}</div>
          <div className="ps-mini-dock">
            {ICON_APPS.filter((a) => a.place === "dock").map(icon)}
          </div>
        </section>

        <div className="ps-icons-head">
          <span className="ps-icons-title">{T.iconOf(selName)}</span>
          <span className="ps-icons-state">{cur ? T.iconMine : T.iconBase}</span>
        </div>
        {photos.length > 0 ? (
          <div className="ps-pics" role="listbox" aria-label={T.iconPics}>
            {photos.map((p, i) => (
              <Pic
                key={p.id}
                phoneId={phone.id}
                photo={p}
                n={i + 1}
                picked={cur === p.id}
                onPick={() => pick(p.id)}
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
          <button
            type="button"
            className="ps-pill tap"
            disabled={!cur}
            onClick={() => pick(undefined)}
          >
            {T.iconReset}
          </button>
        </div>
        <p className="ps-hint ps-icons-hint">{T.iconsHint}</p>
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
