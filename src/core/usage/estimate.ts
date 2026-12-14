import { costOf } from "./price";

/**
 * 답장 한 번의 크기 어림 (토큰). 비용 줄이기 전후를 비교할 때 쓴다.
 * fixed: 지시문(캐릭터·나·관계·기억·규칙) · history: 지난 대화 · fresh: 새 내 말 · output: 답 + 생각
 */
export interface TurnSizes {
  fixed: number;
  history: number;
  fresh: number;
  output: number;
}

/**
 * 답장 한 번 값 (달러).
 * hit: 지시문·지난 대화를 캐시에서 읽었는가 (아니면 새로 적는다) · ttl1h: 1시간 보관으로 적는가
 * historyHit: 지난 대화 부분만 따로 (창이 밀리면 지시문은 맞고 지난 대화는 틀린다)
 */
export function turnCost(
  model: string,
  s: TurnSizes,
  o: { fixedHit: boolean; historyHit: boolean; ttl1h: boolean },
): number | null {
  const hit = (o.fixedHit ? s.fixed : 0) + (o.historyHit ? s.history : 0);
  // 새 내 말은 다음 번에 다시 읽으려고 캐시에 적는다
  const write = (o.fixedHit ? 0 : s.fixed) + (o.historyHit ? 0 : s.history) + s.fresh;
  return costOf(model, {
    input: 0,
    cacheWrite: o.ttl1h ? 0 : write,
    cacheWrite1h: o.ttl1h ? write : 0,
    cacheRead: hit,
    output: s.output,
  });
}
