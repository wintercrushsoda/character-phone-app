import {
  PULL_LIMIT,
  PUSH_LIMIT,
  type PullView,
  RECORD_KEY,
  RECORD_MAX_BYTES,
  type RecordChange,
  type RecordMap,
} from "@core/sync";
import type { Result } from "./service";

/**
 * 동기화 기록을 넣어 두는 표. 기록 하나 = 한 줄 (이름 · 번호 · 값).
 * 바뀔 때마다 계정 전체에서 하나씩 느는 번호(seq)를 새로 붙여서, "이 번호 뒤에 바뀐 것"만 꺼낼 수 있다.
 */
export interface RecordTable {
  /** 지금 가장 큰 번호 (없으면 0) */
  seq(): number;
  /** 변경들을 차례로 넣고 새 번호를 돌려준다. 지운 기록은 값 null로 남는다 */
  put(changes: readonly RecordChange[]): number;
  /** 번호 `since` 뒤의 기록을 번호 순서로 최대 `limit`개 */
  since(since: number, limit: number): { key: string; seq: number; value: unknown }[];
}

/** 지금 살아 있는 기록 전부 (지운 기록은 뺀다). 서버가 계정 데이터를 통째로 계산할 때 쓴다 */
export function allRecords(table: RecordTable): RecordMap {
  const out: RecordMap = new Map();
  for (const r of table.since(0, Number.MAX_SAFE_INTEGER))
    if (r.value !== null) out.set(r.key, r.value);
  return out;
}

/** 동기화 규칙: 받은 변경 확인 · 넣기 · 꺼내기. 같은 기록은 나중에 닿은 쪽이 남는다 */
export class SyncService {
  constructor(private table: RecordTable) {}

  seq(): number {
    return this.table.seq();
  }

  push(changes: unknown): Result<{ seq: number }> {
    if (!Array.isArray(changes) || changes.length > PUSH_LIMIT)
      return { ok: false, error: "bad-request" };
    const clean: RecordChange[] = [];
    for (const c of changes as unknown[]) {
      if (!c || typeof c !== "object") return { ok: false, error: "bad-request" };
      const { key, value } = c as { key?: unknown; value?: unknown };
      if (typeof key !== "string" || !RECORD_KEY.test(key))
        return { ok: false, error: "bad-request" };
      if (value !== null && (typeof value !== "object" || value === undefined))
        return { ok: false, error: "bad-request" };
      if (value !== null && JSON.stringify(value).length > RECORD_MAX_BYTES)
        return { ok: false, error: "bad-request" };
      clean.push({ key, value });
    }
    if (clean.length === 0) return { ok: true, seq: this.table.seq() };
    return { ok: true, seq: this.table.put(clean) };
  }

  pull(since: number, limit = PULL_LIMIT): PullView {
    const rows = this.table.since(Math.max(0, Math.floor(since) || 0), limit + 1);
    const more = rows.length > limit;
    const page = more ? rows.slice(0, limit) : rows;
    const last = page.at(-1);
    return {
      // 서버를 새로 만들어 번호가 줄었으면 화면이 알아채고 다시 올린다 (그래서 since로 올려 주지 않는다)
      seq: more && last ? last.seq : this.table.seq(),
      changes: page.map(({ key, value }) => ({ key, value })),
      more,
    };
  }
}

/** 테스트용: 메모리에만 두는 표 */
export class MemoryRecordTable implements RecordTable {
  private rows = new Map<string, { seq: number; value: unknown }>();
  private last = 0;
  seq() {
    return this.last;
  }
  put(changes: readonly RecordChange[]) {
    for (const c of changes) {
      this.last += 1;
      this.rows.set(c.key, { seq: this.last, value: structuredClone(c.value) });
    }
    return this.last;
  }
  since(since: number, limit: number) {
    return [...this.rows]
      .map(([key, r]) => ({ key, seq: r.seq, value: structuredClone(r.value) }))
      .filter((r) => r.seq > since)
      .sort((a, b) => a.seq - b.seq)
      .slice(0, limit);
  }
}

/** Durable Object의 SQLite에 두는 표 */
export class SqlRecordTable implements RecordTable {
  constructor(private storage: DurableObjectStorage) {
    storage.sql.exec(
      "CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY, seq INTEGER NOT NULL, value TEXT)",
    );
    storage.sql.exec("CREATE INDEX IF NOT EXISTS records_seq ON records (seq)");
  }
  seq() {
    const row = this.storage.sql
      .exec<{ s: number }>("SELECT COALESCE(MAX(seq), 0) AS s FROM records")
      .one();
    return Number(row.s);
  }
  put(changes: readonly RecordChange[]) {
    return this.storage.transactionSync(() => {
      let s = this.seq();
      for (const c of changes) {
        s += 1;
        this.storage.sql.exec(
          "INSERT INTO records (key, seq, value) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET seq = excluded.seq, value = excluded.value",
          c.key,
          s,
          c.value === null ? null : JSON.stringify(c.value),
        );
      }
      return s;
    });
  }
  since(since: number, limit: number) {
    return this.storage.sql
      .exec<{ key: string; seq: number; value: string | null }>(
        "SELECT key, seq, value FROM records WHERE seq > ? ORDER BY seq LIMIT ?",
        since,
        limit,
      )
      .toArray()
      .map((r) => ({
        key: r.key,
        seq: Number(r.seq),
        value: r.value === null ? null : (JSON.parse(r.value) as unknown),
      }));
  }
}
