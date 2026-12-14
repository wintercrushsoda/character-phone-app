import type { PersonaId, Timestamp } from "./ids";

/** 대화하는 "나". 여러 페어에서 함께 쓰인다. */
export interface Persona {
  id: PersonaId;
  name: string;
  photoId: string | null;
  /** 나에 대한 설정 */
  profile: string;
  updatedAt: Timestamp;
}
