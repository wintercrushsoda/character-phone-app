import { describe, expect, it } from "vitest";
import { MemoryRecordTable, SyncService } from "./sync";

describe("동기화 기록", () => {
  it("넣은 순서대로 번호가 붙고, 그 번호 뒤의 것만 꺼낸다", () => {
    const s = new SyncService(new MemoryRecordTable());
    expect(s.pull(0)).toEqual({ seq: 0, changes: [], more: false });
    const a = s.push([{ key: "character:a", value: { id: "a" } }]);
    expect(a).toEqual({ ok: true, seq: 1 });
    s.push([
      { key: "character:b", value: { id: "b" } },
      { key: "character:a", value: null },
    ]);
    expect(s.pull(1).changes).toEqual([
      { key: "character:b", value: { id: "b" } },
      { key: "character:a", value: null },
    ]);
    expect(s.pull(3)).toEqual({ seq: 3, changes: [], more: false });
  });

  it("많으면 나눠서 보낸다", () => {
    const s = new SyncService(new MemoryRecordTable());
    s.push(Array.from({ length: 5 }, (_, i) => ({ key: `memo:p:${i}`, value: { i } })));
    const first = s.pull(0, 3);
    expect(first.more).toBe(true);
    expect(first.changes).toHaveLength(3);
    const rest = s.pull(first.seq, 3);
    expect(rest).toMatchObject({ more: false, seq: 5 });
    expect(rest.changes).toHaveLength(2);
  });

  it("이상한 이름·값은 받지 않는다", () => {
    const s = new SyncService(new MemoryRecordTable());
    expect(s.push([{ key: "../x", value: {} }])).toMatchObject({ ok: false });
    expect(s.push([{ key: "character:a", value: "글자" }])).toMatchObject({ ok: false });
    expect(s.push({})).toMatchObject({ ok: false });
    expect(s.push([{ key: "character:a", value: { t: "x".repeat(300_000) } }])).toMatchObject({
      ok: false,
    });
    expect(s.seq()).toBe(0);
  });
});
