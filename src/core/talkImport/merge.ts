import type { TalkDraft } from "./draft";

export type MergeMode = "append" | "replace";

/** 고른 줄을 페어 글(관계·이야기)에 넣는다. 바꾸기여도 고른 줄이 없는 칸은 그대로 둔다 */
export function mergePairText(
  now: { relationship: string; memory: string },
  picked: Pick<TalkDraft, "relationship" | "memory">,
  mode: MergeMode,
): { relationship: string; memory: string } {
  return {
    relationship: put(now.relationship, picked.relationship, mode),
    memory: put(now.memory, picked.memory, mode),
  };
}

/** 성격·말투 제안은 캐릭터 프로필 뒤에 이어 붙인다 (캐릭터는 다른 페어도 같이 쓰므로 지우지 않는다) */
export function mergeCharacterText(
  now: { profile: string; speechExamples: string },
  picked: Pick<TalkDraft, "personality" | "speech">,
): { profile: string; speechExamples: string } {
  return {
    profile: put(now.profile, picked.personality, "append"),
    speechExamples: put(now.speechExamples, picked.speech, "append"),
  };
}

function put(now: string, lines: readonly string[], mode: MergeMode): string {
  if (lines.length === 0) return now;
  const add = lines.join("\n");
  if (mode === "replace" || !now.trim()) return add;
  return `${now.trimEnd()}\n${add}`;
}

/** 답장마다 더 읽게 되는 글자 수 (페어·캐릭터 글은 모두 지시문에 들어간다) */
export function addedChars(picked: TalkDraft): number {
  return Object.values(picked)
    .flat()
    .reduce((n, l) => n + l.length + 1, 0);
}
