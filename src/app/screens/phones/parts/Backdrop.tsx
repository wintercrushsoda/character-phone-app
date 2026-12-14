import { reduced, Wallpaper } from "@app/shell";
import { phoneColorVars } from "@app/theme";
import type { Phone, PhoneColors } from "@core/types";
import { blurPx, wallpaperOf } from "@core/wallpaper";
import type { CSSProperties } from "react";

/** 배경이 카드 한 칸 넘어갈 때 같이 움직이는 거리 (카드 거리의 약 9%) */
const SHIFT_PX = 28;

/**
 * 폰 목록 바깥 배경 (시안 V1·V2). 가운데와 바로 양옆 폰의 배경을 한 장씩 겹쳐 두고,
 * 넘기는 정도만큼 다음 폰 배경을 진하게 한다. 손을 놓으면 카드와 같은 곡선 360ms로 마저 바뀐다.
 * 어두운 덮개(.pm-veil)는 이 밖에 있어서 바뀌지 않는다.
 *
 * 겹치는 순서: 번호가 클수록 위. 위 장의 투명도만 바꾸면 아래 장이 늘 꽉 차 있어 중간에 어두워지지 않는다.
 */
export function Backdrop({
  phones,
  index,
  pos,
  dragging,
  addColors,
}: {
  phones: Phone[];
  /** 지금 가운데 칸 (마지막 칸 = 새 폰) */
  index: number;
  /** 손을 따라가는 지금 위치 (index ± 넘긴 정도) */
  pos: number;
  dragging: boolean;
  /** 새 폰 칸의 배경 색 */
  addColors: PhoneColors;
}) {
  const still = reduced();
  // 움직임 줄이기: 끄는 동안엔 바뀌지 않고, 놓은 뒤 180ms 투명도만
  const f = still && dragging ? index : pos;
  const last = phones.length;
  const slots = [index - 1, index, index + 1].filter((n) => n >= 0 && n <= last);
  const transition = dragging
    ? "none"
    : still
      ? "opacity var(--mo-reduced) ease"
      : "opacity 360ms var(--ease), transform 360ms var(--ease)";

  return (
    <div className="pm-bgs" aria-hidden="true">
      {slots.map((n) => {
        const phone = phones[n];
        // 아래 장(지금 위치보다 앞)은 꽉 차 있고, 위 장은 다가온 만큼만 보인다
        const opacity = n <= f ? 1 : Math.max(0, Math.min(1, 1 - (n - f)));
        const style: CSSProperties = {
          opacity,
          transform: still ? undefined : `translateX(${-(f - n) * SHIFT_PX}px)`,
          transition,
          zIndex: n,
        };
        return phone ? (
          <PhoneBackdrop key={phone.id} phone={phone} style={style} />
        ) : (
          <div
            key="add"
            className="pm-bg"
            style={{ ...phoneColorVars(addColors), ...style } as CSSProperties}
          >
            <span className="pm-bg-blob pm-bg-blob--1" />
            <span className="pm-bg-blob pm-bg-blob--2" />
          </div>
        );
      })}
    </div>
  );
}

/** 한 폰의 바깥 배경: 따로 고른 바깥 배경이 있으면 그것, 없으면 잠금화면 배경 (P-07, K4) */
function PhoneBackdrop({ phone, style }: { phone: Phone; style: CSSProperties }) {
  const wall = wallpaperOf(phone);
  const look = wall.ownOutside ? wall.outside : wall.lock;
  // 흐림은 그 폰의 꾸미기 값, 따로 고르지 않았으면 이 화면 기본 흐림
  const blur = wall.ownOutside ? { "--pm-blur": `${blurPx(wall.blur)}px` } : {};
  return (
    <div
      className="pm-bg"
      style={{ ...phoneColorVars(look.colors), ...blur, ...style } as CSSProperties}
    >
      <span className="pm-bg-blob pm-bg-blob--1" />
      <span className="pm-bg-blob pm-bg-blob--2" />
      {look.kind === "photo" && (
        <div className="pm-bg-photo">
          {/* 세 장을 겹쳐 두므로 작은 그림으로 (흐림이 약하면 원본) */}
          <Wallpaper look={look} small={!wall.ownOutside || wall.blur >= 30} />
        </div>
      )}
    </div>
  );
}
