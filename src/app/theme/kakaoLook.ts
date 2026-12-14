import type { KakaoBubble, KakaoLook } from "@core/types";
import type { CSSProperties } from "react";

/**
 * 카카오톡 테마 그림 모양(KakaoLook) → 메신저가 쓰는 CSS 변수와 표시.
 * 말풍선 그림은 늘어나는 한 줄(capX·capY)을 기준으로 아홉 칸으로 잘라(border-image) 글 길이만큼 늘린다.
 * 자르는 자리는 그림 크기에 대한 %라서 그림이 몇 배 크기든 같다.
 */
function bubbleVars(prefix: string, b: KakaoBubble): Record<string, string> {
  const right = Math.max(0, b.w - b.capX - 1);
  const bottom = Math.max(0, b.h - b.capY - 1);
  const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(3)}%`;
  const [t, l, bt, r] = b.inset;
  return {
    [`--k-${prefix}-img`]: `url("${b.src}")`,
    [`--k-${prefix}-slice`]: `${pct(b.capY, b.h)} ${pct(right, b.w)} ${pct(bottom, b.h)} ${pct(b.capX, b.w)}`,
    [`--k-${prefix}-border`]: `${b.capY}px ${right}px ${bottom}px ${b.capX}px`,
    // 카카오 글자 자리는 위·왼쪽·아래·오른쪽, CSS padding은 위·오른쪽·아래·왼쪽
    [`--k-${prefix}-pad`]: `${t}px ${r}px ${bt}px ${l}px`,
    [`--k-${prefix}-minw`]: `${b.w}px`,
    [`--k-${prefix}-minh`]: `${b.h}px`,
  };
}

/** 메신저 .ms 에 덮어쓸 변수. bgUrl은 공용 그림 칸에서 꺼낸 바탕 그림 주소 */
export function kakaoVars(look: KakaoLook | undefined, bgUrl: string | null): CSSProperties {
  if (!look) return {};
  const me = look.me;
  const other = look.other;
  return {
    ...(me ? bubbleVars("me", me) : {}),
    ...(me ? bubbleVars("meg", look.meGroup ?? me) : {}),
    ...(other ? bubbleVars("ot", other) : {}),
    ...(other ? bubbleVars("otg", look.otherGroup ?? other) : {}),
    ...(look.meInk ? { "--chat-me-ink": look.meInk } : {}),
    ...(look.otherInk ? { "--chat-other-ink": look.otherInk } : {}),
    ...(look.inputBg ? { "--chat-input": look.inputBg } : {}),
    ...(bgUrl ? { "--k-bg": `url("${bgUrl}")` } : {}),
    ...(look.profile ? { "--k-profile": `url("${look.profile}")` } : {}),
  } as CSSProperties;
}

/** 어떤 그림이 있는지 (CSS가 data-k-* 로 골라 쓴다) */
export function kakaoAttrs(look: KakaoLook | undefined, bgUrl: string | null) {
  return {
    "data-k-me": look?.me ? true : undefined,
    "data-k-other": look?.other ? true : undefined,
    "data-k-bg": bgUrl ? true : undefined,
    "data-k-profile": look?.profile ? true : undefined,
  };
}
