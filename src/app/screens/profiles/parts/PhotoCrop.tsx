import type { CropSource } from "@app/photos";
import { useBackLayer } from "@app/state";
import { CENTER, type Crop, clampCrop } from "@core/photos";
import { useEffect, useRef, useState } from "react";
import { COPY } from "../copy";

/** 화살표 단추 한 번에 옮기는 거리 (px) */
const STEP_PX = 8;

/**
 * 사진 맞추기 화면 (시안 H4): 어두운 바탕 가운데 둥근 네모 칸에 사진을 끌어 옮기고, 막대로 키운다.
 * 칸이 비지 않게 사진 가장자리는 칸 안으로 못 들어온다. Esc는 취소, 화살표는 8px씩 옮긴다.
 */
export function PhotoCrop({
  source,
  onCancel,
  onDone,
  onRepick,
}: {
  source: CropSource;
  onCancel: () => void;
  onDone: (crop: Crop) => void;
  /** "다른 사진 고르기" */
  onRepick: () => void;
}) {
  const size = { width: source.width, height: source.height };
  const [crop, setCrop] = useState<Crop>(() => clampCrop(size, source.crop ?? CENTER));
  const frame = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [grabbing, setGrabbing] = useState(false);

  // 다른 사진으로 바뀌면 가운데부터 다시
  // biome-ignore lint/correctness/useExhaustiveDependencies: 사진이 바뀔 때만
  useEffect(() => {
    setCrop(clampCrop(size, source.crop ?? CENTER));
  }, [source.url]);

  /** 칸 한 변의 화면 크기 (px). 값은 칸 한 변 = 1로 적으므로 px를 이것으로 나눈다 */
  const side = () => frame.current?.getBoundingClientRect().width || 280;
  const moveBy = (dx: number, dy: number, from = crop) =>
    setCrop(clampCrop(size, { ...from, x: from.x + dx / side(), y: from.y + dy / side() }));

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

  const m = Math.min(source.width, source.height) || 1;
  // 사진 크기를 칸 한 변에 대한 비율(%)로: zoom 1이면 짧은 쪽이 칸에 꼭 맞는다
  const w = (source.width / m) * crop.zoom * 100;
  const h = (source.height / m) * crop.zoom * 100;

  return (
    <div
      ref={root}
      className="pf-crop"
      role="dialog"
      aria-modal="true"
      aria-label={COPY.photo.cropTitle}
      tabIndex={-1}
      onKeyDown={(e) => {
        const d = {
          ArrowLeft: [-STEP_PX, 0],
          ArrowRight: [STEP_PX, 0],
          ArrowUp: [0, -STEP_PX],
          ArrowDown: [0, STEP_PX],
        }[e.key];
        // 막대에 초점이 있으면 화살표는 확대에 쓴다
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
          <span className="pf-crop-title">{COPY.photo.cropTitle}</span>
          <button
            type="button"
            className="pf-crop-btn pf-press"
            data-tone="main"
            onClick={() => onDone(crop)}
          >
            {COPY.photo.done}
          </button>
        </div>

        <div
          className="pf-crop-stage"
          data-grab={grabbing}
          onPointerDown={(e) => {
            drag.current = { px: e.clientX, py: e.clientY, x: crop.x, y: crop.y };
            e.currentTarget.setPointerCapture?.(e.pointerId);
            setGrabbing(true);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            moveBy(e.clientX - d.px, e.clientY - d.py, { ...crop, x: d.x, y: d.y });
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
          <span ref={frame} className="pf-crop-frame" aria-hidden="true">
            <img
              src={source.url}
              alt=""
              draggable={false}
              className="pf-crop-img"
              style={{
                width: `${w}%`,
                height: `${h}%`,
                // 칸 가운데에서 x, y만큼 (칸 한 변 = 100%)
                left: `${50 + crop.x * 100}%`,
                top: `${50 + crop.y * 100}%`,
              }}
            />
          </span>
          <span className="pf-crop-ring" aria-hidden="true" />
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
              max={300}
              step={5}
              value={Math.round(crop.zoom * 100)}
              aria-label={COPY.photo.zoom}
              onChange={(e) =>
                setCrop(clampCrop(size, { ...crop, zoom: Number(e.target.value) / 100 }))
              }
            />
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="4" />
            </svg>
          </label>
          <p className="pf-crop-hint">{COPY.photo.cropHint}</p>
          <button type="button" className="pf-crop-btn pf-press" data-size="big" onClick={onRepick}>
            {COPY.photo.repick}
          </button>
        </div>
      </div>
    </div>
  );
}
