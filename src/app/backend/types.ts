import type { Crop, PhotoMeta } from "@core/photos";
import type {
  AccountData,
  Memo,
  Message,
  PairId,
  Phone,
  PhoneId,
  Room,
  SpendLimit,
  UsageDay,
} from "@core/types";

/** 모든 폰이 같이 쓰는 저장 칸 (결정 0006) */
export type CommonPart = "characters" | "personas" | "pairs" | "phones";

/** 저장 담당이 지켜야 할 규칙. local과 remote가 똑같이 따른다. 기능이 생길 때마다 여기에 추가한다. */
export interface Backend {
  kind: "local" | "remote";
  status(): Promise<BackendStatus>;
  /** 계정 데이터 전부. 처음이면 예시 폰을 넣어 두고 돌려준다. */
  load(): Promise<AccountData>;
  /** 다른 기기에서 바뀐 데이터를 받는다 (② 내 서버만). 바뀐 뒤의 데이터 전부를 넘긴다 */
  subscribe?(fn: (data: AccountData) => void): () => void;
  /** 폰 하나를 고쳐서 저장한다 (같은 ID를 덮어씀) */
  savePhone(phone: Phone): Promise<void>;
  /** 페어 하나의 대화방과 메시지를 통째로 저장한다 (그 페어 칸만 덮어씀) */
  savePairChat(pairId: PairId, rooms: Room[], messages: Message[]): Promise<void>;
  /** 공통 칸 하나(캐릭터·나·페어·폰 목록)를 통째로 저장한다 */
  saveCommon<K extends CommonPart>(part: K, list: AccountData[K]): Promise<void>;
  /** 지운 페어의 대화 칸을 없앤다 */
  removePairChat(pairId: PairId): Promise<void>;
  /** 폰 하나의 메모를 통째로 저장한다 (그 폰 칸만 덮어씀). 빈 목록이면 칸을 없앤다 */
  savePhoneMemos(phoneId: PhoneId, memos: Memo[]): Promise<void>;
  /** AI 사용량(하루 묶음 전부)과 비용 한도를 저장한다 */
  saveUsage(days: UsageDay[], limit: SpendLimit | null): Promise<void>;
  /**
   * 데이터를 통째로 바꾼다 (백업 불러오기, D-04). 지금 데이터는 모두 지운다.
   * photos는 사진 목록(② 내 서버에서 다른 기기에 알릴 것). 사진 내용은 app/photos가 따로 넣는다.
   */
  replaceAll(data: AccountData, photos: (PhotoMeta & { crop?: Crop })[]): Promise<void>;
}

export interface BackendStatus {
  ok: boolean;
  /** 화면에 그대로 보여 줄 한 줄 설명 */
  label: string;
}
