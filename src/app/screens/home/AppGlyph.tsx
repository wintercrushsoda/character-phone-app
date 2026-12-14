import { usePhotoUrl } from "@app/photos";
import {
  BASE_GLYPHS,
  glyphPath,
  type IconAppId,
  parseIcon,
  TEXT_ICON_COLORS,
  TEXT_ICON_DARK,
} from "@core/phoneSettings";
import { weekday } from "@core/summary";
import type { CSSProperties } from "react";

/**
 * 같은 규칙의 선 그림 하나 (시안 A1): 24칸, 선 굵기 1.7, 둥근 끝·둥근 꺾임.
 * filled면 선 대신 그 색으로 채운다(메신저 말풍선).
 */
export function LineGlyph({ d, size, filled }: { d: string; size: number; filled?: string }) {
  return (
    <svg
      className="app-glyph"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ?? "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

/** 앱마다 기본 아이콘 그림 (홈 화면과 폰 설정 > 앱 아이콘 미리 보기가 같이 쓴다) */
export function AppGlyph({ app, now, size = 30 }: { app: IconAppId; now: number; size?: number }) {
  if (app === "calendar")
    return (
      <span className="home-cal" aria-hidden="true">
        <span className="home-cal-week">{weekday(now).slice(0, 1)}</span>
        <span className="home-cal-day num">{new Date(now).getDate()}</span>
      </span>
    );
  if (app === "messenger")
    return <LineGlyph d={BASE_GLYPHS.messenger} size={size} filled="var(--p-c1)" />;
  return <LineGlyph d={BASE_GLYPHS[app]} size={size} />;
}

/**
 * 아이콘 칸에 붙일 속성. 고른 모양(기본·사진·그림·글자)을 data-face로 알려 CSS가 바탕을 고른다.
 * 글자 아이콘은 고른 바탕 색을 직접 칠한다.
 */
export function faceProps(raw: string | undefined): {
  "data-face": "base" | "photo" | "glyph" | "text";
  style?: CSSProperties;
} {
  const c = parseIcon(raw);
  if (!c) return { "data-face": "base" };
  if (c.kind !== "text") return { "data-face": c.kind };
  return {
    "data-face": "text",
    style: {
      background: TEXT_ICON_COLORS[c.color],
      color: c.color === TEXT_ICON_DARK ? "#FFF6F9" : "#2A1520",
    },
  };
}

/**
 * 아이콘 칸 안: 고른 것이 있으면 그것, 없으면 기본 그림.
 * size = 칸 크기(px). 그림은 칸의 48%, 글자는 40%.
 */
export function AppFace({
  app,
  raw,
  phoneId,
  now,
  size = 62,
}: {
  app: IconAppId;
  raw: string | undefined;
  phoneId: string;
  now: number;
  size?: number;
}) {
  const c = parseIcon(raw);
  const glyph = Math.round(size * 0.48);
  if (c?.kind === "glyph") return <LineGlyph d={glyphPath(c.glyph)} size={glyph} />;
  if (c?.kind === "text")
    return (
      <span
        className="app-face-text"
        style={{ fontSize: Math.round(size * 0.4) }}
        aria-hidden="true"
      >
        {c.text}
      </span>
    );
  return (
    <>
      <AppGlyph app={app} now={now} size={glyph} />
      {c?.kind === "photo" && <IconPhoto phoneId={phoneId} photoId={c.photoId} />}
    </>
  );
}

/**
 * 앱 아이콘으로 고른 사진 (시안 L2). 가운데를 네모로 잘라 칸을 꽉 채운다.
 * 사진이 없거나(지웠거나) 아직 못 읽었으면 아무것도 그리지 않아 기본 그림이 보인다.
 */
export function IconPhoto({ phoneId, photoId }: { phoneId: string; photoId: string | undefined }) {
  const url = usePhotoUrl(phoneId, photoId ?? null, "thumb");
  return url ? <img className="home-icon-photo" src={url} alt="" draggable={false} /> : null;
}
