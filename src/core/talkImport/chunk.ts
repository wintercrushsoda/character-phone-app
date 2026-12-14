import type { ReadTalk } from "./read";

/** AI에게 한 번에 보내는 글자 수. 너무 크면 앞부분을 놓치기 쉽고, 작으면 부르는 횟수가 늘어 비싸다 */
export const PART_CHARS = 60_000;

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
  for (const t of talks) {
    if (t.lines.length) {
      for (const l of t.lines)
        blocks.push(`${l.who === "character" ? names.character : names.me}: ${l.text}`);
    } else blocks.push(...t.plain.split(/\n{2,}/).filter((p) => p.trim()));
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
