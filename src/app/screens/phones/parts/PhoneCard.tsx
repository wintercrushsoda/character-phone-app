import { Wallpaper } from "@app/shell";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import type { PhoneSummary } from "@core/summary";
import { wallpaperOf } from "@core/wallpaper";
import type { MouseEvent } from "react";
import { LockScreen } from "../../lock";
import { SCREEN_H, SCREEN_W } from "../layout";

interface CardProps {
  /** 가운데에서 떨어진 정도. 0 = 가운데, 1 = 바로 옆. 끄는 동안엔 소수 (시안 V1) */
  distance: number;
  width: number;
  height: number;
  radius: number;
  label: string;
  onClick: (e: MouseEvent) => void;
}

function cardStyle({ distance, width, height, radius }: CardProps) {
  return {
    width,
    height,
    borderRadius: radius,
    // 멀어질수록 8%까지 작아지고, 바로 옆은 0.4 · 더 먼 옆은 0.2만 보인다
    transform: `scale(${1 - 0.08 * Math.min(distance, 1)})`,
    opacity: distance <= 1 ? 1 - 0.6 * distance : Math.max(0.2, 0.4 - 0.2 * (distance - 1)),
  };
}

/** 폰 카드: 그 폰의 실제 잠금화면(390×844)을 그대로 줄여서 보여 준다. */
export function PhoneCard(
  props: CardProps & {
    href: string;
    summary: PhoneSummary;
    scale: number;
    now: number;
    battery: number | null;
    /** 카드 메뉴가 열려 살짝 작아진 상태 (시안 X1·X2) */
    held?: boolean;
  },
) {
  const { summary } = props;
  // 꾸미기에서 고른 잠금화면 배경 (P-07)
  const lock = wallpaperOf(summary.phone).lock;
  return (
    <a
      href={props.href}
      className="pm-card"
      data-center={props.distance < 0.5}
      draggable={false}
      onClick={props.onClick}
      style={{ ...cardStyle(props), ...(props.held ? { transform: "scale(0.94)" } : {}) }}
    >
      <div
        className="pm-thumb scheme-dark"
        inert
        aria-hidden="true"
        style={{
          ...phoneColorVars(lock.colors),
          width: SCREEN_W,
          height: SCREEN_H,
          transform: `scale(${props.scale})`,
        }}
      >
        <Wallpaper look={lock} />
        <LockScreen summary={summary} now={props.now} battery={props.battery} preview />
      </div>
      <span className="sr-only">{props.label}</span>
    </a>
  );
}

/** 맨 끝 "새 폰 추가" 카드 */
export function AddCard(props: CardProps) {
  return (
    <button
      type="button"
      className="pm-card pm-add"
      data-center={props.distance < 0.5}
      aria-label={props.label}
      onClick={props.onClick}
      style={cardStyle(props)}
    >
      <span className="pm-add-plus glass-button">
        <Icon name="plus" size={26} stroke={2} />
      </span>
      새 폰 추가
    </button>
  );
}
