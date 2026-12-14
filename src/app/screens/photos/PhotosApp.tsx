import { addPhotos, pickImages, removePhoto, usePhotos, usePhotoUrl } from "@app/photos";
import { Presence, StatusBar } from "@app/shell";
import { useBackLayer } from "@app/state";
import { EmptyState, Icon, useToast } from "@app/ui";
import { withoutIconPhoto } from "@core/phoneSettings";
import { groupByMonth, newestFirst, type PhotoMeta } from "@core/photos";
import { formatShortDate } from "@core/summary";
import type { Phone } from "@core/types";
import { photoWallKey } from "@core/wallpaper";
import { useEffect, useRef, useState } from "react";
import { COPY as T } from "./copy";
import "./photos.css";

type Sheet = "wall" | "remove" | null;

/**
 * 사진첩 (X-01, 시안 X1). 달마다 3칸 격자 → 누르면 한 장 보기(어두운 바탕 + 아래 유리 독).
 * 독의 "배경으로 쓰기"는 이 폰의 잠금·홈 배경을 바꾼다 (P-07 내 사진).
 */
export function PhotosApp({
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
  const photos = usePhotos(phone.id);
  const [viewId, setViewId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);
  // 뒤로 가기: 창 → 닫기, 한 장 보기 → 격자로
  useBackLayer(viewId !== null, () => setViewId(null));
  useBackLayer(sheet !== null, () => setSheet(null));
  /** 방금 넣은 사진은 살짝 떠오른다 */
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());

  const list = newestFirst(photos ?? []);
  const idx = viewId ? list.findIndex((p) => p.id === viewId) : -1;
  const shown = idx >= 0 ? list[idx] : undefined;
  const go = (d: number) => {
    const next = list[idx + d];
    if (next) setViewId(next.id);
  };

  /** Esc: 창 → 한 장 보기 → (모아 보기는 그대로). 한 장 보기에서 ←·→ */
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onKey.current = (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      if (sheet) setSheet(null);
      else setViewId(null);
    }
    if (shown && !sheet && e.key === "ArrowLeft") go(-1);
    if (shown && !sheet && e.key === "ArrowRight") go(1);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const add = async () => {
    if (busy) return;
    const files = await pickImages();
    if (!files.length) return;
    setBusy(true);
    toast(T.adding);
    try {
      const added = await addPhotos(phone.id, files);
      setFresh(new Set(added.map((p) => p.id)));
      toast(added.length ? T.added(added.length) : T.addFailed);
    } finally {
      setBusy(false);
    }
  };

  const setWall = (where: "both" | "lock" | "home") => {
    if (!shown) return;
    const key = photoWallKey(shown.id);
    const w = phone.wallpaper ?? {};
    savePhone({
      ...phone,
      wallpaper: {
        ...w,
        lock: where === "home" ? w.lock : key,
        home: where === "lock" ? w.home : key,
        // 새로 고른 사진은 가운데 꽉 채움부터 (자리는 꾸미기에서 맞춘다, 시안 K3)
        lockFit: where === "home" ? w.lockFit : undefined,
        homeFit: where === "lock" ? w.homeFit : undefined,
      },
    });
    setSheet(null);
    toast(T.wallDone(where === "both" ? T.wallBoth : where === "lock" ? "잠금화면" : "홈 화면"));
  };

  const remove = async () => {
    if (!shown) return;
    const rest = list.filter((p) => p.id !== shown.id);
    const next = rest[Math.min(idx, rest.length - 1)];
    // 배경으로 쓰던 사진이면 그 배경은 처음 배경으로, 앱 아이콘으로 쓰던 사진이면 기본 아이콘으로,
    // 채팅방 배경 사진이면 사진 없음으로 돌아간다
    const key = photoWallKey(shown.id);
    const w = phone.wallpaper;
    const wallUsed = w && (w.lock === key || w.home === key || w.outside === key);
    const icons = withoutIconPhoto(phone, shown.id);
    const ct = phone.chatTheme;
    const chatUsed = ct?.photo?.from === "photo" && ct.photo.id === shown.id;
    if (wallUsed || icons || chatUsed) {
      savePhone({
        ...phone,
        ...(w && wallUsed
          ? {
              wallpaper: {
                ...w,
                lock: w.lock === key ? undefined : w.lock,
                home: w.home === key ? undefined : w.home,
                lockFit: w.lock === key ? undefined : w.lockFit,
                homeFit: w.home === key ? undefined : w.homeFit,
                outside: w.outside === key ? undefined : w.outside,
              },
            }
          : {}),
        ...(icons ? { appIcons: icons } : {}),
        ...(ct && chatUsed ? { chatTheme: { ...ct, photo: undefined } } : {}),
      });
    }
    setSheet(null);
    setViewId(next?.id ?? null);
    await removePhoto(phone.id, shown.id);
    toast(T.removed);
  };

  return (
    <div className="ph">
      <StatusBar now={now} battery={battery} />

      <div className="ph-grid-view" inert={!!shown}>
        <div className="ph-head">
          <span className="ph-titles">
            <h1 className="ph-h1">{T.title}</h1>
            {photos && <span className="ph-count num">{T.count(list.length)}</span>}
          </span>
          <button
            type="button"
            className="ph-add tap"
            aria-label={T.add}
            aria-busy={busy}
            onClick={() => void add()}
          >
            <Icon name="plus" size={20} stroke={2.2} />
          </button>
        </div>
        {photos && list.length === 0 && (
          <EmptyState
            icon="photo"
            text={T.empty}
            action={T.emptyAction}
            onAction={() => void add()}
          />
        )}
        <div className="ph-scroll">
          {groupByMonth(list, now).map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="ph-month">{g.label}</h2>
              <div className="ph-grid">
                {g.items.map((p) => (
                  <Thumb
                    key={p.id}
                    photo={p}
                    fresh={fresh.has(p.id)}
                    onOpen={() => setViewId(p.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      {shown && (
        <div
          className="ph-view"
          role="dialog"
          aria-modal="true"
          aria-label={T.photoLabel(formatShortDate(shown.addedAt))}
          inert={!!sheet}
        >
          <div className="ph-bar">
            <button
              type="button"
              className="ph-round glass-button tap"
              aria-label={T.toGrid}
              onClick={() => setViewId(null)}
            >
              <Icon name="chevronLeft" size={22} stroke={1.9} />
            </button>
            <span className="ph-bar-mid">
              <span className="ph-bar-day">{formatShortDate(shown.addedAt)}</span>
              <span className="ph-bar-from">{T.mine}</span>
            </span>
            <span className="ph-pos num" aria-hidden="true">
              {idx + 1} / {list.length}
            </span>
          </div>
          <div className="ph-stage">
            <button
              type="button"
              className="ph-side ph-side--prev"
              aria-label={T.prev}
              disabled={idx <= 0}
              onClick={() => go(-1)}
            />
            <Full key={shown.id} photo={shown} />
            <button
              type="button"
              className="ph-side ph-side--next"
              aria-label={T.next}
              disabled={idx >= list.length - 1}
              onClick={() => go(1)}
            />
          </div>
          <div className="ph-dock">
            <button type="button" className="ph-wall" onClick={() => setSheet("wall")}>
              <Icon name="photo" size={20} stroke={1.8} />
              {T.useAsWall}
            </button>
            <span className="ph-dock-line" aria-hidden="true" />
            <button
              type="button"
              className="ph-trash tap"
              aria-label={T.remove}
              onClick={() => setSheet("remove")}
            >
              <Icon name="trash" size={22} />
            </button>
          </div>
        </div>
      )}

      <Presence value={sheet}>
        {(sheet) => (
          <>
            <div className="ph-dim mo-scrim" aria-hidden="true" onClick={() => setSheet(null)} />
            <div
              className="ph-sheet mo-sheet glass-dark"
              role="dialog"
              aria-modal="true"
              aria-label={sheet === "wall" ? T.wallTitle : T.removeTitle}
            >
              <p className="ph-sheet-title">{sheet === "wall" ? T.wallTitle : T.removeTitle}</p>
              <p className="ph-sheet-body">{sheet === "wall" ? T.wallBody : T.removeBody}</p>
              <div className="ph-sheet-acts">
                {sheet === "wall" ? (
                  <>
                    <button
                      type="button"
                      className="ph-pill tap"
                      data-tone="main"
                      onClick={() => setWall("both")}
                    >
                      {T.wallBoth}
                    </button>
                    <button type="button" className="ph-pill tap" onClick={() => setWall("lock")}>
                      {T.wallLock}
                    </button>
                    <button type="button" className="ph-pill tap" onClick={() => setWall("home")}>
                      {T.wallHome}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ph-pill tap"
                      data-tone="danger"
                      onClick={() => void remove()}
                    >
                      {T.removeYes}
                    </button>
                    <button type="button" className="ph-pill tap" onClick={() => setSheet(null)}>
                      {T.cancel}
                    </button>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </Presence>
    </div>
  );
}

function Thumb({ photo, fresh, onOpen }: { photo: PhotoMeta; fresh: boolean; onOpen: () => void }) {
  const url = usePhotoUrl(photo.phoneId, photo.id, "thumb");
  return (
    <button
      type="button"
      className="ph-thumb tap"
      data-fresh={fresh || undefined}
      aria-label={`${formatShortDate(photo.addedAt)}, ${T.mine}`}
      onClick={onOpen}
    >
      {url && <img src={url} alt="" draggable={false} />}
    </button>
  );
}

/** 한 장 크게. 원본을 읽는 동안은 작은 그림을 먼저 보여 준다 */
function Full({ photo }: { photo: PhotoMeta }) {
  const thumb = usePhotoUrl(photo.phoneId, photo.id, "thumb");
  const full = usePhotoUrl(photo.phoneId, photo.id, "full");
  const src = full ?? thumb;
  return src ? (
    <img
      className="ph-full"
      src={src}
      width={photo.width}
      height={photo.height}
      alt=""
      draggable={false}
    />
  ) : null;
}
