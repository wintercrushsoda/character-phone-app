import type { InitiativeCue } from "@core/initiative";
import type { AccountData, PairId, RoomId, Timestamp } from "@core/types";

/** 멈추기 신호. 브라우저의 AbortSignal이 이 모양을 그대로 따른다 */
export interface StopSignal {
  readonly aborted: boolean;
  addEventListener(type: "abort", listener: () => void): void;
}

/** 캐릭터 답장을 받을 때 넘기는 것 */
export interface ReplyRequest {
  data: AccountData;
  pairId: PairId;
  roomId: RoomId;
  /** 보내는 시각 (AI에 지금 시각을 알려 준다) */
  now: Timestamp;
  /** 멈추기(C-10)를 누르거나 대화방을 나가면 멈춘다 */
  signal: StopSignal;
  /** 글자가 오는 대로 지금까지 받은 글 전체를 알려 준다 (A-04). 한 번에 주는 곳은 부르지 않는다 */
  onText?: (soFar: string) => void;
  /** 있으면 내 말에 대한 답장이 아니라 캐릭터가 먼저 보내는 톡이다 (I-03·I-04) */
  cue?: InitiativeCue;
}

/**
 * 캐릭터 답장을 만들어 주는 곳. 화면은 이 규칙만 알고, 실제로 누가 답하는지는 모른다.
 * 앱은 AI(`app/ai`)를 쓰고, 테스트는 예시 답장(core/sample)을 끼울 수 있다.
 * 돌려주는 글은 빈 줄로 나뉜 곳마다 말풍선이 따로 생긴다.
 * 답을 못 받으면 오류를 던진다 (AI 오류는 core/ai의 AiError로 종류를 알린다).
 */
export interface ReplySource {
  reply(request: ReplyRequest): Promise<string>;
}
