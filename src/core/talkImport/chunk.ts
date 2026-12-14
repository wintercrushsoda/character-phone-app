import { cleanText } from "./clean";
import type { ReadTalk } from "./read";

/**
 * AI에게 한 번에 보내는 글자 수. 1차 읽기 모델(Haiku 5.5)은 10만 토큰까지 싼 값이라 그 아래로 맞춘다.
 * 작으면 부르는 횟수가 늘어 지시문을 여러 번 읽느라 비싸진다.
 */
export const PART_CHARS = 80_000;

/** 읽을 범위: 전체 또는 최근 N개 말 (대화 기록일 때만) */
export type TalkRange = "all" | number;

/** 범위를 적용한다. 대화 기록 말을 모두 이어 붙인 순서에서 뒤쪽 N개만 남긴다. 그냥 글은 그대로 */
export function limitTalks(talks: readonly ReadTalk[], range: TalkRange): ReadTalk[] {
  if (range === "all") return [...talks];
  let left = range;
  const out: ReadTalk[] = [];
  for (const t of [...talks].reverse()) {
    if (!t.lines.length) {
      out.unshift(t);
      continue;
    }
    const lines = left > 0 ? t.lines.slice(-left) : [];
    left -= lines.length;
    if (lines.length)
      out.unshift({ ...t, lines, chars: lines.reduce((n, l) => n + l.text.length, 0) });
  }
  return out;
}

/** 이보다 말이 많으면 처음부터 최근 SUGGESTED_RANGE개만 읽기를 권한다 (전부도 고를 수 있다) */
export const BIG_LINES = 3_000;
export const SUGGESTED_RANGE = 2_000;

/** 처음 보여 줄 범위: 아주 긴 대화는 최근 2,000개, 아니면 전부 */
export const suggestRange = (lines: number): TalkRange =>
  lines > BIG_LINES ? SUGGESTED_RANGE : "all";

/** 대화 기록의 말 수 합계 */
export const lineCount = (talks: readonly ReadTalk[]) =>
  talks.reduce((n, t) => n + t.lines.length, 0);

/**
 * 읽은 글들을 AI가 한 번에 읽을 묶음으로 나눈다. 말 중간에서는 자르지 않는다
 * (말 하나가 묶음보다 길면 그 말만 따로 자른다).
 * names: 대화 기록에 붙일 이름 (이 앱의 캐릭터·나 이름)
 */
export function splitParts(
  talks: readonly ReadTalk[],
  names: { character: string; me: string },
  size = PART_CHARS,
): string[] {
  const blocks: string[] = [];
  // 걸러 낸 뒤 나누므로 묶음 수(=비용)가 줄어든다. 겹침은 파일 전체에서 본다
  const seen = new Set<string>();
  for (const t of talks) {
    if (t.lines.length) {
      for (const l of t.lines) {
        const text = cleanText(l.text, seen);
        if (text) blocks.push(`${l.who === "character" ? names.character : names.me}: ${text}`);
      }
    } else
      blocks.push(
        ...cleanText(t.plain, seen)
          .split(/\n{2,}/)
          .filter((p) => p.trim()),
      );
  }
  const parts: string[] = [];
  let now = "";
  for (const raw of blocks) {
    for (const block of cut(raw, size)) {
      if (now && now.length + block.length + 2 > size) {
        parts.push(now);
        now = "";
      }
      now = now ? `${now}\n\n${block}` : block;
    }
  }
  if (now) parts.push(now);
  return parts;
}

function cut(text: string, size: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
}
