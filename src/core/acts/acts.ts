import type { Pair } from "@core/types";

/**
 * 행동 묘사 (C-14). 캐릭터 말 속 "*웃으며*"처럼 별표로 감싼 부분이 몸짓·표정이다.
 * 화면은 별표를 떼고 흐린 기울임 글씨로 보여 주고, 끈 페어는 그 부분을 빼고 말만 보여 준다.
 */

/** 이 페어가 행동 묘사를 쓰는지. 예전에 저장해 이 칸이 없는 페어는 켠 것으로 본다 (시안 H3 기본값) */
export function actsOn(pair: Pick<Pair, "actions"> | undefined): boolean {
  return pair?.actions !== false;
}

/** 말풍선 글의 한 조각. act가 true면 몸짓(별표는 뗀 글) */
export interface TextPart {
  text: string;
  act: boolean;
}

const ACT = /(\*[^*\n]+\*)/;

/** 글을 말 / 몸짓 조각으로 나눈다. show가 false면 몸짓 조각은 빼고 앞뒤 빈칸을 다듬는다 */
export function splitActs(text: string, show: boolean): TextPart[] {
  const parts: TextPart[] = [];
  for (const p of text.split(ACT)) {
    if (!p) continue;
    const act = p.length > 2 && p.startsWith("*") && p.endsWith("*");
    if (act && !show) continue;
    parts.push({ text: act ? p.slice(1, -1) : p, act });
  }
  if (!show) {
    const merged = parts
      .map((p) => p.text)
      .join("")
      .replace(/\s{2,}/g, " ")
      .trim();
    return merged ? [{ text: merged, act: false }] : [];
  }
  return parts;
}

/** 별표 없는 한 줄 글 (길게 누르기 미리 보기·복사·화면 읽기 프로그램·배너용) */
export function plainActs(text: string, show: boolean): string {
  return splitActs(text, show)
    .map((p) => p.text)
    .join("");
}
