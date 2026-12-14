import { usePhotoUrl } from "@app/photos";
import { useBackLayer } from "@app/state";
import { formatClock, formatLongDate } from "@core/summary";
import type { WallFit } from "@core/types";
import { dragFit, FIT_ZOOM_MAX } from "@core/wallpaper";
import { useEffect, useRef, useState } from "react";
import { COPY } from "../copy";

const T = COPY.wallpaper;
/** 화살표 단추 한 번에 옮기는 거리 (px) */
const STEP_PX = 8;
/** 폰 화면 비율 (390×844) */
const RATIO = 390 / 844;

/**
 * 배경 사진 맞추기 (시안 K3). H4 프로필 사진 맞추기와 같은 화면에 칸만 폰 화면 모양이다.
 * 잠금화면이면 시계, 홈 화면이면 아이콘 자리를 칸 위에 흐리게 그려서 보며 맞춘다.
 * 칸이 비지 않게 사진은 늘 칸을 꽉 채운다. Esc·뒤로 가기는 취소, 화살표는 8px씩 옮긴다.
 */
export function WallCrop({
  phoneId,
  photo,
  fit: start,
  screen,
  now,
  onCancel,
  onDone,
}: {
  phoneId: string;
  photo: { id: string; width: number; height: number };
  fit: WallFit;
  screen: "both" | "lock" | "home";
  now: number;
  onCancel: () => void;
  onDone: (fit: WallFit) => void;
}) {
  const url = usePhotoUrl(phoneId, photo.id, "full");
  const [fit, setFit] = useState<WallFit>(start);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  // 칸 크기는 남는 자리에 맞춘다 (화면이 낮으면 칸도 작아진다)
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStage({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fh = Math.max(120, Math.min(stage.h - 32, (stage.w - 48) / RATIO));
  const frame = { w: fh * RATIO, h: fh };
  const image = { w: photo.width || 1, h: photo.height || 1 };

  const moveBy = (dx: number, dy: number) => setFit((f) => dragFit(f, frame, image, dx, dy));

  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useBackLayer(true, () => cancel.current());
  useEffect(() => {
    root.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // 사진을 칸 기준 자리로: 꽉 채운 뒤 z배, 남는 만큼 x·y 비율로 민다 (fitStyle과 같은 계산)
  const s = Math.max(frame.w / image.w, frame.h / image.h) * fit.z;
  const iw = image.w * s;
  const ih = image.h * s;
  const left = (frame.w - iw) * fit.x;
  const top = (frame.h - ih) * fit.y;
  const title = screen === "home" ? T.cropHome : screen === "lock" ? T.cropLock : T.cropTitle;

  return (
    <div
      ref={root}
      className="pf-crop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={(e) => {
        const d = {
          ArrowLeft: [-STEP_PX, 0],
          ArrowRight: [STEP_PX, 0],
          ArrowUp: [0, -STEP_PX],
          ArrowDown: [0, STEP_PX],
        }[e.key];
        if (!d || (e.target as HTMLElement).tagName === "INPUT") return;
        e.preventDefault();
        moveBy(d[0] ?? 0, d[1] ?? 0);
      }}
    >
      <div className="pf-crop-col">
        <div className="pf-crop-head">
          <button type="button" className="pf-crop-btn pf-press" onClick={onCancel}>
            {COPY.cancel}
          </button>
          <span className="pf-crop-title">{title}</span>
          <button
            type="button"
            className="pf-crop-btn pf-press"
            data-tone="main"
            onClick={() => onDone(fit)}
          >
            {COPY.photo.done}
          </button>
        </div>

        <div
          ref={stageRef}
          className="pf-crop-stage"
          data-grab={grabbing}
          onPointerDown={(e) => {
            drag.current = { px: e.clientX, py: e.clientY };
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setGrabbing(true);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            moveBy(e.clientX - d.px, e.clientY - d.py);
            drag.current = { px: e.clientX, py: e.clientY };
          }}
          onPointerUp={() => {
            drag.current = null;
            setGrabbing(false);
          }}
          onPointerCancel={() => {
            drag.current = null;
            setGrabbing(false);
          }}
        >
          {stage.w > 0 && (
            <span
              className="wcrop-frame"
              aria-hidden="true"
              style={{ width: frame.w, height: frame.h }}
            >
              {url && (
                <img
                  src={url}
                  alt=""
                  draggable={false}
                  className="wcrop-img"
                  style={{ width: iw, height: ih, left, top }}
                />
              )}
              <span className="wcrop-ring" />
              {screen === "home" ? (
                <span className="wcrop-home">
                  <span className="wcrop-icons">
                    {Array.from({ length: 8 }, (_, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: 늘 같은 8칸
                      <span key={i} className="wcrop-icon" />
                    ))}
                  </span>
                  <span className="wcrop-dock" />
                </span>
              ) : (
                <span className="wcrop-lock">
                  <span className="wcrop-date">{formatLongDate(now)}</span>
                  <span className="wcrop-time num">{formatClock(now)}</span>
                </span>
              )}
            </span>
          )}
        </div>

        <div className="pf-crop-foot">
          <label className="pf-crop-zoom">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" rx="3" />
            </svg>
            <input
              className="pf-range"
              type="range"
              min={100}
              max={FIT_ZOOM_MAX * 100}
              step={5}
              value={Math.round(fit.z * 100)}
              aria-label={COPY.photo.zoom}
              onChange={(e) => setFit((f) => ({ ...f, z: Number(e.target.value) / 100 }))}
            />
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="4" />
            </svg>
          </label>
          <p className="pf-crop-hint">{screen === "home" ? T.cropHintHome : T.cropHint}</p>
        </div>
      </div>
    </div>
  );
}
