import type { Message } from "@core/types";

/** 최근 캐릭터 답장 몇 번을 살펴볼지 */
export const REPEAT_WINDOW = 8;
/** 알려 줄 표현 수 */
const MAX_PHRASES = 5;
/** 두세 어절 표현은 이만큼의 답장에 나오면 반복으로 본다 */
const MIN_TURNS_PHRASE = 3;
/** 한 어절은 흔한 말이 많아 더 자주 나와야 반복으로 본다 */
const MIN_TURNS_WORD = 4;

/** 앞뒤 문장부호·별표를 떼어 낸 어절. ㅋㅋ·ㅠㅠ처럼 자음·모음만 있는 것은 빈 글이 된다 */
function cleanWord(raw: string): string {
  const word = raw.replace(/^[\s.,!?~…'"“”‘’()*[\]-]+|[\s.,!?…'"“”‘’()*[\]-]+$/g, "");
  return /^[ㄱ-ㅣ\s.,!?~…^;:-]*$/.test(word) ? "" : word;
}

/** 답장 한 번(연달아 보낸 말풍선 묶음)에 들어 있는 1~3어절 표현 모음. 줄을 넘어 잇지 않는다 */
function phrasesOf(text: string): Set<string> {
  const found = new Set<string>();
  for (const line of text.split("\n")) {
    const words = line.split(/\s+/).map(cleanWord);
    for (let i = 0; i < words.length; i++) {
      for (let len = 1; len <= 3 && i + len <= words.length; len++) {
        const part = words.slice(i, i + len);
        if (part.some((w) => !w)) break;
        found.add(part.join(" "));
      }
    }
  }
  return found;
}

/** 캐릭터가 연달아 보낸 말풍선을 답장 하나로 묶는다 (가장 최근 것부터 limit개) */
function recentReplies(messages: readonly Message[], limit: number): string[] {
  const replies: string[] = [];
  let current: string[] = [];
  for (const m of messages) {
    if (m.deleted) continue;
    if (m.sender === "character") {
      current.push(m.text);
      continue;
    }
    if (current.length) replies.push(current.join("\n"));
    current = [];
  }
  if (current.length) replies.push(current.join("\n"));
  return replies.slice(-limit);
}

/**
 * 최근 캐릭터 답장에서 여러 번 되풀이된 표현을 찾는다.
 * 같은 답장 안에서 여러 번 나온 것은 한 번으로 센다. 긴 표현에 들어 있는 짧은 표현은 빼고,
 * 많이 나온 것부터 최대 몇 개만 돌려준다.
 */
export function findRepeatedPhrases(
  messages: readonly Message[],
  window = REPEAT_WINDOW,
): string[] {
  const replies = recentReplies(messages, window);
  if (replies.length < MIN_TURNS_PHRASE) return [];
  const counts = new Map<string, number>();
  for (const reply of replies)
    for (const p of phrasesOf(reply)) counts.set(p, (counts.get(p) ?? 0) + 1);

  const repeated = [...counts]
    .filter(([p, c]) => {
      const single = !p.includes(" ");
      if (single) return c >= MIN_TURNS_WORD && [...p].length >= 2;
      return c >= MIN_TURNS_PHRASE;
    })
    // 많이 나온 것 먼저, 같으면 긴 것 먼저
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);

  const picked: string[] = [];
  for (const [p] of repeated) {
    if (picked.some((q) => q.includes(p) || p.includes(q))) continue;
    picked.push(p);
    if (picked.length >= MAX_PHRASES) break;
  }
  return picked;
}
