import type { AccountData, Memo, MemoId, PhoneId } from "@core/types";
import { describe, expect, it } from "vitest";
import { memosOf, memoTitle, removeMemo, saveMemo } from "./memos";

const memo = (id: string, phoneId: string, updatedAt: number, title = "", body = ""): Memo => ({
  id: id as MemoId,
  phoneId: phoneId as PhoneId,
  title,
  body,
  updatedAt,
});
const data = (memos: Memo[]) => ({ memos }) as unknown as AccountData;

describe("메모", () => {
  it("이 폰 메모만, 최근 것이 위로", () => {
    const d = data([memo("a", "p1", 1, "옛"), memo("b", "p2", 3, "남"), memo("c", "p1", 2, "새")]);
    expect(memosOf(d, "p1" as PhoneId).map((m) => m.id)).toEqual(["c", "a"]);
  });
  it("제목이 없으면 본문 첫 줄", () => {
    expect(memoTitle({ title: " ", body: "\n  장보기 목록\n우유" })).toBe("장보기 목록");
  });
  it("저장: 새로 넣기, 같으면 그대로, 비우면 지우기", () => {
    const d = data([]);
    const one = saveMemo(d, memo("a", "p1", 1, "제목", "내용"));
    expect(one.memos).toHaveLength(1);
    expect(saveMemo(one, memo("a", "p1", 5, "제목", "내용"))).toBe(one);
    expect(saveMemo(one, memo("a", "p1", 5, "", " ")).memos).toHaveLength(0);
    expect(removeMemo(one, "a" as MemoId).memos).toHaveLength(0);
    expect(removeMemo(one, "없음" as MemoId)).toBe(one);
  });
});
