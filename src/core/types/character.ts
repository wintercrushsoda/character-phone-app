import type { CharacterId, Timestamp } from "./ids";

/** 대화 상대 캐릭터. 여러 페어에서 함께 쓰인다. */
export interface Character {
  id: CharacterId;
  name: string;
  /** 사진 저장 번호. 없으면 기본 그림. */
  photoId: string | null;
  /** 성격·배경 설정 */
  profile: string;
  /** 말투 예시 */
  speechExamples: string;
  updatedAt: Timestamp;
}
