import type { AccountData, Memo, MemoId, PhoneId } from "@core/types";

/** 메모 계산 (X-02). 모두 원본을 고치지 않고 새 AccountData를 돌려준다 */

/** 이 폰의 메모. 최근에 고친 것이 위로 */
export function memosOf(data: AccountData, phoneId: PhoneId): Memo[] {
  return data.memos.filter((m) => m.phoneId === phoneId).sort((a, b) => b.updatedAt - a.updatedAt);
}

/** 목록에 보일 제목: 제목이 없으면 본문 첫 줄 */
export function memoTitle(m: Pick<Memo, "title" | "body">): string {
  return m.title.trim() || firstLine(m.body);
}

/** 본문 첫 줄 (빈 줄은 건너뛴다) */
export function firstLine(body: string): string {
  return (
    body
      .split("\n")
      .map((l) => l.trim())
      .find(Boolean) ?? ""
  );
}

/** 비어 있는 메모인지 (제목도 내용도 없음) */
export const isBlankMemo = (m: Pick<Memo, "title" | "body">) => !m.title.trim() && !m.body.trim();

/**
 * 메모 저장. 비어 있으면 지운다 (빈 메모는 남기지 않는다).
 * 같은 번호가 있으면 고치고, 없으면 새로 넣는다. 바뀐 것이 없으면 그대로.
 */
export function saveMemo(data: AccountData, memo: Memo): AccountData {
  if (isBlankMemo(memo)) return removeMemo(data, memo.id);
  const old = data.memos.find((m) => m.id === memo.id);
  if (old && old.title === memo.title && old.body === memo.body) return data;
  return { ...data, memos: [...data.memos.filter((m) => m.id !== memo.id), memo] };
}

export function removeMemo(data: AccountData, id: MemoId): AccountData {
  if (!data.memos.some((m) => m.id === id)) return data;
  return { ...data, memos: data.memos.filter((m) => m.id !== id) };
}
