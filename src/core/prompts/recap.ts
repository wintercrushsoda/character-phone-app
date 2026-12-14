import type { ChatPrompt } from "@core/ai";
import type { AccountData, Message, PairId } from "@core/types";
import { PROMPT_TEXT as T } from "./text";

/** 요약에 넣는 메시지 한 개 글 길이 상한 (아주 긴 말 하나가 요금을 키우지 않게) */
const LINE_MAX = 400;

/**
 * 지난 대화 요약 만들기 (recapPlan이 고른 메시지). 싼 모델로 한 번 부른다.
 * 지시문은 짧게 두고, 기록은 "이름: 말" 줄로 보낸다.
 */
export function buildRecapPrompt(
  data: AccountData,
  pairId: PairId,
  before: string,
  add: readonly Message[],
): ChatPrompt {
  const pair = data.pairs.find((p) => p.id === pairId);
  const name = data.characters.find((c) => c.id === pair?.characterId)?.name.trim() || "캐릭터";
  const me = data.personas.find((p) => p.id === pair?.personaId)?.name.trim() || "나";
  const log = add
    .map((m) => {
      const text = `${m.photoIds.length ? `${T.photo} ` : ""}${m.text.trim()}`.slice(0, LINE_MAX);
      if (!text) return "";
      const who = m.sender === "character" ? name : m.sender === "me" ? me : "상황";
      return T.recapLine(who, text);
    })
    .filter(Boolean)
    .join("\n");
  return {
    system: "",
    turns: [{ role: "user", text: T.recapAsk(name, me, before, log) }],
    context: "",
  };
}
