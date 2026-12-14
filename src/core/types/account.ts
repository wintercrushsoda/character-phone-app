import type { Character } from "./character";
import type { Memo } from "./memo";
import type { Message, Room } from "./message";
import type { Pair } from "./pair";
import type { Persona } from "./persona";
import type { Phone } from "./phone";
import type { SpendLimit, UsageDay } from "./usage";

/** 한 사람(계정)의 데이터 전부. 화면은 이것을 받아서 그린다. */
export interface AccountData {
  characters: Character[];
  personas: Persona[];
  pairs: Pair[];
  /** 순서 = 폰 관리 화면에서 넘기는 순서 */
  phones: Phone[];
  rooms: Room[];
  messages: Message[];
  /** 메모. 폰마다 따로 저장한다 */
  memos: Memo[];
  /** AI 사용량 (하루 × 페어마다 하나). 없으면 아직 쓴 적 없음 */
  usage?: UsageDay[];
  /** 비용 한도. 없으면 정하지 않음 */
  spendLimit?: SpendLimit | null;
}
