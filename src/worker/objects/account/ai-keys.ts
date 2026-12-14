import type { ProviderId } from "@core/ai";
import type { Sealed } from "@worker/security";
import type { KeyValueStore } from "./store";

/** 저장소에 두는 AI 키 한 개. 원문 없이 잠근 모양과 가린 모양만 둔다 */
export interface AiKeyRecord {
  sealed: Sealed;
  mask: string;
  updatedAt: number;
}

const key = (p: ProviderId) => `aikey:${p}`;

/**
 * 계정 저장소 안의 AI 키 칸 (A-08). 잠그고 여는 일은 바깥(routes)에서 하고 여기는 보관만 한다.
 * 그래서 이 저장소에는 설치 비밀번호도, 키 원문도 들어오지 않는다.
 */
export class AiKeyShelf {
  constructor(private store: KeyValueStore) {}

  get(p: ProviderId): Promise<AiKeyRecord | undefined> {
    return this.store.get<AiKeyRecord>(key(p));
  }
  async put(p: ProviderId, rec: AiKeyRecord): Promise<void> {
    await this.store.put(key(p), rec);
  }
  async remove(p: ProviderId): Promise<void> {
    await this.store.delete(key(p));
  }
}
