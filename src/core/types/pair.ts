import type { CharacterId, PairId, PersonaId, Timestamp } from "./ids";

/** 먼저 톡 빈도. off면 캐릭터가 먼저 연락하지 않는다. */
export type InitiativeLevel = "off" | "rare" | "normal" | "often";

/** 나 × 캐릭터 한 쌍. 둘의 관계와 기억, 대화방이 여기에 쌓인다. */
export interface Pair {
  id: PairId;
  characterId: CharacterId;
  personaId: PersonaId;
  /** 둘의 관계·현재 상황 */
  relationship: string;
  /** 지금까지의 이야기 */
  memory: string;
  /** 첫 인사. 비어 있으면 캐릭터가 먼저 말하지 않는다. */
  greeting: string;
  initiative: InitiativeLevel;
  /**
   * 행동 묘사 허용 (C-14). true면 캐릭터가 "*웃으며*"처럼 별표 안에 짧은 행동을 섞을 수 있다.
   * false면 메신저에 치는 말만 쓴다. 없으면 켠 것으로 본다 (시안 H3 기본값, 예전 페어에는 이 칸이 없다)
   */
  actions?: boolean;
  /** 먼저 톡을 보내지 않는 시간. 예: { from: 1, to: 8 } = 새벽 1시~8시 */
  quietHours: { from: number; to: number } | null;
  /** 둘이 함께하기 시작한 날. 잠금화면 기념일(D+)을 여기서 센다. */
  startedAt: Timestamp;
  updatedAt: Timestamp;
}
