import type { MemoId, PhoneId, Timestamp } from "./ids";

/** 메모 (X-02). 폰마다 따로 저장한다 (결정 0006: 폰 칸) */
export interface Memo {
  id: MemoId;
  phoneId: PhoneId;
  /** 비어 있으면 화면에서 본문 첫 줄을 제목으로 보여 준다 */
  title: string;
  body: string;
  updatedAt: Timestamp;
}
