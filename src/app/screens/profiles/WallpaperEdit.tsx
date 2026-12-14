import { pickImages, usePhotos, usePhotoTrials, usePhotoUrl } from "@app/photos";
import { Wallpaper } from "@app/shell";
import { goBack, homeHref, useAccountData, useActions, useNow } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon, useToast } from "@app/ui";
import { newestFirst, type PhotoMeta } from "@core/photos";
import { PHONE_PALETTES } from "@core/profiles";
import { formatClock, formatLongDate } from "@core/summary";
import type { Phone, WallFit } from "@core/types";
import {
  blurPx,
  FIT_CENTER,
  lookName,
  lookOf,
  photoWallKey,
  WALL_KINDS,
  type WallKind,
  type WallLook,
  wallKey,
  wallpaperOf,
} from "@core/wallpaper";
import { type CSSProperties, useState } from "react";
import { COPY } from "./copy";
import { Segmented } from "./parts/Fields";
import { Missing, SaveButton } from "./parts/Page";
import { Sheet } from "./parts/Sheet";
import { WallCrop } from "./parts/WallCrop";
import { useEditor } from "./useEditor";
import "./wallpaper.css";

const T = COPY.wallpaper;
/** 바깥 흐림이 이보다 낮으면 바깥 사진도 원본으로 (작은 그림은 덜 흐리면 깨져 보인다) */
const SHARP_BELOW = 30;
type Target = (typeof T.targets)[number][0];

/**
 * 꾸미기 · 배경 (P-07, 시안 K1 모바일 · K2 PC). 폰 관리 → 꾸미기 → 배경.
 * 이 폰 사진첩의 내 사진(시안 K3, 고르면 폰 화면 모양 칸에 맞추기) 또는
 * 사진 없이 만든 기본 배경(모양 3 × 색 묶음 6)을 잠금·홈에 고르고, 넓은 화면의 바깥 흐린 배경을 정한다.
 * 고르면 미리 보기와 이 화면 바깥 배경이 바로 바뀌고, 저장해야 폰에 남는다.
 */
export function WallpaperEdit({ phoneId }: { phoneId: string }) {
  const data = useAccountData();
  if (!data) return null;
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return <Missing backLabel={T.back} onBack={() => goBack(homeHref)} />;
  return <WallpaperForm phone={phone} />;
}

function WallpaperForm({ phone }: { phone: Phone }) {
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  const w = phone.wallpaper ?? {};
  const saved = {
    lock: w.lock ?? "",
    home: w.home ?? "",
    outside: w.outside && w.outside !== "same" ? w.outside : "same",
    blur: wallpaperOf(phone).blur,
    lockFit: w.lockFit as WallFit | undefined,
    homeFit: w.homeFit as WallFit | undefined,
  };
  const { draft, set, dirty, sheet, close, guard } = useEditor(saved);
  const [target, setTarget] = useState<Target>("both");
  const photos = newestFirst(usePhotos(phone.id) ?? []);
  // 다른 앨범에서 넣어 본 사진: 저장할 때 쓴 것만 남는다
  const trials = usePhotoTrials(phone.id);
  // 사진 맞추기 중: 고른 사진과, 취소하면 돌아갈 값
  const [crop, setCrop] = useState<{
    photo: PhotoMeta;
    fit: WallFit;
    prev: Pick<typeof draft, "lock" | "home">;
  } | null>(null);

  const lock = lookOf(draft.lock || undefined, phone.colors, phone.id, draft.lockFit);
  const home = lookOf(draft.home || undefined, phone.colors, phone.id, draft.homeFit);
  const ownOutside = draft.outside !== "same";
  const outside = ownOutside ? lookOf(draft.outside, phone.colors, phone.id) : home;
  const current = target === "home" ? home : lock;
  const [kind, setKind] = useState<WallKind>(current.kind === "photo" ? "blob" : current.kind);

  const pick = (key: string) => {
    if (target !== "home") set("lock", key);
    if (target !== "lock") set("home", key);
  };
  const isPicked = (key: string) =>
    target === "home"
      ? draft.home === key
      : target === "lock"
        ? draft.lock === key
        : draft.lock === key && draft.home === key;
  const nameOf = (look: WallLook) =>
    look.photo
      ? `${lookName(look)} · ${T.photoOf(photos.findIndex((p) => p.id === look.photo?.id) + 1)}`
      : lookName(look);
  const pickedName =
    target === "both" && draft.lock !== draft.home
      ? T.both(nameOf(lock), nameOf(home))
      : nameOf(current);

  /** 사진을 고르면 바로 배경으로 놓고 맞추기 화면을 연다. 같은 사진이면 맞춘 자리에서 이어서 */
  const openCrop = (photo: PhotoMeta) => {
    const key = photoWallKey(photo.id);
    const same = (target === "home" ? draft.home : draft.lock) === key;
    const fit = (same && (target === "home" ? draft.homeFit : draft.lockFit)) || FIT_CENTER;
    setCrop({ photo, fit, prev: { lock: draft.lock, home: draft.home } });
    pick(key);
  };
  const cancelCrop = () => {
    if (crop) {
      set("lock", crop.prev.lock);
      set("home", crop.prev.home);
    }
    setCrop(null);
  };
  const doneCrop = (fit: WallFit) => {
    if (target !== "home") set("lockFit", fit);
    if (target !== "lock") set("homeFit", fit);
    setCrop(null);
    toast(T.putDone(target === "both" ? T.lockHome : target === "lock" ? T.lock : T.home));
  };
  /** 다른 앨범에서 한 장: 넣어 보기로 넣고, 잠금·홈이면 맞추기 화면, 바깥 배경이면 바로 고름 */
  const otherAlbum = async (to: "wall" | "outside" = "wall") => {
    const [file] = await pickImages(false);
    if (!file) return;
    const added = await trials.add(file);
    if (!added) return toast(T.photoFailed);
    if (to === "outside") set("outside", photoWallKey(added.id));
    else openCrop(added);
  };

  const save = () => {
    const isPhoto = (key: string) => key.startsWith("photo:");
    actions.savePhone({
      ...phone,
      wallpaper: {
        lock: draft.lock || undefined,
        home: draft.home || undefined,
        outside: ownOutside ? draft.outside : undefined,
        blur: draft.blur,
        lockFit: isPhoto(draft.lock) ? draft.lockFit : undefined,
        homeFit: isPhoto(draft.home) ? draft.homeFit : undefined,
      },
    });
    // 넣어 보기만 하고 안 쓴 사진은 사진첩에 남기지 않는다
    trials.settle(
      [draft.lock, draft.home, ownOutside ? draft.outside : ""]
        .filter(isPhoto)
        .map((k) => k.slice("photo:".length)),
    );
    toast(T.saved);
  };

  return (
    <main
      className="pf wpe"
      data-kind={outside.kind}
      style={
        {
          ...phoneColorVars(outside.colors),
          "--stage-blur": `${blurPx(draft.blur)}px`,
        } as CSSProperties
      }
    >
      <div className="wpe-outer" aria-hidden="true">
        {outside.kind === "photo" && <Wallpaper look={outside} small={draft.blur >= SHARP_BELOW} />}
      </div>
      <div className="wpe-veil" aria-hidden="true" />

      {/* PC: 가운데 지금 폰 잠금화면 (시안 K2) */}
      <section className="wpe-stage" aria-label={T.bigPreview(phone.name)}>
        <span className="wpe-stage-name">{phone.name}</span>
        <span className="wpe-stage-hint">{T.editing}</span>
        <Mini look={lock} screen="lock" now={now} big label={T.bigPreview(phone.name)} />
      </section>

      <div className="wpe-panel">
        <header className="pf-head">
          <button
            type="button"
            className="pf-back glass-button tap"
            aria-label={T.back}
            onClick={() => guard(() => goBack(homeHref))}
          >
            <Icon name="chevronLeft" size={20} stroke={1.8} />
          </button>
          <h1 className="pf-title">{T.title}</h1>
          <div className="pf-head-end">
            <SaveButton label={COPY.save} on={dirty} onSave={save} />
          </div>
        </header>
        <div className="pf-scroll">
          <div className="pf-inner">
            <div className="wpe-previews">
              <Mini
                look={lock}
                screen="lock"
                now={now}
                on={target !== "home"}
                label={T.lockPreview}
                caption={T.lock}
              />
              <Mini
                look={home}
                screen="home"
                now={now}
                on={target !== "lock"}
                label={T.homePreview}
                caption={T.home}
              />
            </div>

            <div className="wpe-gap">
              <Segmented label={T.target} options={T.targets} value={target} onPick={setTarget} />
            </div>

            {/* 배경 (K4): 한 줄에 [사진 넣기 · 이 폰 사진첩 | 기본 배경 6개]. 모양 알약은 기본 배경만 바꾼다 */}
            <div className="wpe-head">
              <span className="wpe-label">{T.wall}</span>
              <span className="wpe-picked">{pickedName}</span>
            </div>
            <Segmented label={T.kind} options={WALL_KINDS} value={kind} onPick={setKind} small />
            <div className="wpe-walls" role="listbox" aria-label={T.wall}>
              <button
                type="button"
                className="wpe-photo-add glass-dock tap"
                aria-label={T.otherAlbumLabel}
                onClick={() => void otherAlbum()}
              >
                <span className="wpe-photo-plus" aria-hidden="true">
                  <Icon name="plus" size={18} stroke={2.2} />
                </span>
                <span aria-hidden="true">{T.addPhoto}</span>
              </button>
              {photos.map((p, i) => {
                const on = isPicked(photoWallKey(p.id));
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={on}
                    aria-label={`${T.photoOf(i + 1)}${on ? T.picked : ""}`}
                    className="wpe-wall tap scheme-dark"
                    onClick={() => openCrop(p)}
                  >
                    <PhotoThumb phoneId={phone.id} id={p.id} />
                    {on && (
                      <span className="wpe-check" aria-hidden="true">
                        <Icon name="check" size={12} stroke={3} />
                      </span>
                    )}
                  </button>
                );
              })}
              <span className="wpe-split" aria-hidden="true" />
              {PHONE_PALETTES.map((p) => {
                const key = wallKey(kind, p.id);
                const on = isPicked(key);
                const look = lookOf(key, phone.colors);
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={on}
                    aria-label={`${lookName(look)}${on ? T.picked : ""}`}
                    className="wpe-wall tap scheme-dark"
                    onClick={() => pick(key)}
                  >
                    <Wallpaper look={look} />
                    {on && (
                      <span className="wpe-check" aria-hidden="true">
                        <Icon name="check" size={12} stroke={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {current.photo && (
              <button
                type="button"
                className="wpe-refit glass-dock tap"
                onClick={() => {
                  const p = photos.find((x) => x.id === current.photo?.id);
                  if (p) openCrop(p);
                }}
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 2v14a2 2 0 0 0 2 2h14" />
                  <path d="M18 22V8a2 2 0 0 0-2-2H2" />
                </svg>
                {T.refit}
              </button>
            )}
            <p className="pf-hint">{T.wallHint}</p>

            {/* 바깥 배경: 넓은 화면에서 폰 바깥에 깔리는 흐린 배경 */}
            <div className="pf-section pf-section--far">
              <span className="wpe-label wpe-label--block">{T.outside}</span>
              <div className="wpe-card glass-widget">
                <div role="radiogroup" aria-label={T.outside}>
                  {(
                    [
                      ["same", T.follow],
                      ["own", T.own],
                    ] as const
                  ).map(([id, label]) => {
                    const on = id === "same" ? !ownOutside : ownOutside;
                    return (
                      // biome-ignore lint/a11y/useSemanticElements: 줄 전체를 누르는 고르기라 버튼에 radio 역할을 준다
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        className="wpe-mode"
                        onClick={() =>
                          set(
                            "outside",
                            id === "same"
                              ? "same"
                              : ownOutside
                                ? draft.outside
                                : wallKey(
                                    "grad",
                                    home.paletteId ?? PHONE_PALETTES[0]?.id ?? "rose",
                                  ),
                          )
                        }
                      >
                        <span>{label}</span>
                        <span className="wpe-radio" data-on={on} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
                {ownOutside && (
                  <div className="wpe-dots" role="listbox" aria-label={T.outsidePick}>
                    <button
                      type="button"
                      className="wpe-dot wpe-dot--add tap"
                      aria-label={T.outsideAdd}
                      onClick={() => void otherAlbum("outside")}
                    >
                      <span className="wpe-photo-plus wpe-photo-plus--small" aria-hidden="true">
                        <Icon name="plus" size={15} stroke={2.4} />
                      </span>
                    </button>
                    {photos.map((p, i) => {
                      const key = photoWallKey(p.id);
                      const on = draft.outside === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="option"
                          aria-selected={on}
                          aria-label={`${T.photoOf(i + 1)}${on ? T.picked : ""}`}
                          className="wpe-dot wpe-dot--photo tap"
                          data-on={on}
                          onClick={() => set("outside", key)}
                        >
                          <PhotoThumb phoneId={phone.id} id={p.id} />
                        </button>
                      );
                    })}
                    <span className="wpe-split wpe-split--small" aria-hidden="true" />
                    {PHONE_PALETTES.map((p) => {
                      const key = wallKey("grad", p.id);
                      const on = draft.outside === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          role="option"
                          aria-selected={on}
                          aria-label={T.gradOf(p.label)}
                          className="wpe-dot tap"
                          data-on={on}
                          onClick={() => set("outside", key)}
                        >
                          <Wallpaper look={lookOf(key, phone.colors)} />
                        </button>
                      );
                    })}
                  </div>
                )}
                <label className="wpe-blur">
                  <span className="wpe-blur-head">
                    <span>{T.blur}</span>
                    <span className="num">{T.blurText(draft.blur)}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={draft.blur}
                    aria-label={T.blurLabel}
                    className="wpe-range"
                    onChange={(e) => set("blur", Number(e.target.value))}
                  />
                </label>
              </div>
              <p className="pf-hint">{T.outsideHint}</p>
            </div>
          </div>
        </div>
      </div>
      {sheet && <Sheet spec={sheet} onClose={close} />}
      {crop && (
        <WallCrop
          phoneId={phone.id}
          photo={crop.photo}
          fit={crop.fit}
          screen={target}
          now={now}
          onCancel={cancelCrop}
          onDone={doneCrop}
        />
      )}
    </main>
  );
}

/** 사진첩 작은 그림 한 장 */
function PhotoThumb({ phoneId, id }: { phoneId: string; id: string }) {
  const url = usePhotoUrl(phoneId, id, "thumb");
  return url ? <img className="wpe-wall-img" src={url} alt="" draggable={false} /> : null;
}

/** 잠금·홈 작은 미리 보기 (132×286). big이면 PC 가운데 큰 폰 */
function Mini({
  look,
  screen,
  now,
  on = false,
  big = false,
  label,
  caption,
}: {
  look: WallLook;
  screen: "lock" | "home";
  now: number;
  on?: boolean;
  big?: boolean;
  label: string;
  caption?: string;
}) {
  return (
    <span className="wpe-mini-wrap">
      <span
        className="wpe-mini scheme-dark"
        data-big={big || undefined}
        data-on={on}
        role="img"
        aria-label={label}
        style={phoneColorVars(look.colors)}
      >
        <Wallpaper look={look} />
        {screen === "lock" ? (
          <span className="wpe-mini-lock">
            <span className="wpe-mini-date">{formatLongDate(now)}</span>
            <span className="wpe-mini-time num">{formatClock(now)}</span>
            <span className="wpe-mini-card" />
          </span>
        ) : (
          <span className="wpe-mini-home">
            <span className="wpe-mini-widgets">
              <span />
              <span />
            </span>
            <span className="wpe-mini-icons">
              <span />
              <span />
              <span />
              <span />
            </span>
            <span className="wpe-mini-dock" />
          </span>
        )}
      </span>
      {caption && <span className="wpe-mini-caption">{caption}</span>}
    </span>
  );
}
