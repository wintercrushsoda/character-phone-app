import { onSessionChange, signedOut, whenRegistered } from "@app/devices";
import {
  applyRecords,
  diffScope,
  fromRecords,
  PUSH_LIMIT,
  type RecordChange,
  type RecordMap,
  same,
  toRecords,
} from "@core/sync";
import type { AccountData } from "@core/types";
import { loadAll, loadExisting, saveAll } from "../local";
import { connectLive } from "./live";
import { type NetFail, pullSince, pushChanges } from "./net";

/**
 * 여러 기기 동기화 (D-03). 이 기기 저장(localStorage)을 바로 쓰는 사본으로 두고, 서버와 기록 단위로 맞춘다.
 * - 고치면: 이 기기에 바로 저장 → 바뀐 기록을 "보낼 것"에 넣고 잠시 뒤 서버로 보낸다 (끊겨 있으면 나중에)
 * - 다른 기기가 고치면: 웹소켓으로 바뀐 번호가 오고, 그 뒤 기록만 받아 넣는다
 * - 같은 기록을 두 기기가 고치면 서버에 나중에 닿은 쪽이 남는다
 */

const SEQ_KEY = "cp:sync:seq";
/** 계정 데이터 밖의 기록 (사진 목록 photo:*). 계정 데이터 저장과 따로 둔다 */
const EXTRA_KEY = "cp:sync:extra";
const PENDING_KEY = "cp:sync:pending";
const PUSH_DELAY_MS = 300;

type Listener = (data: AccountData) => void;

export class SyncEngine {
  private map: RecordMap = new Map();
  /** 서버에서 마지막으로 받은 번호. null이면 아직 한 번도 맞춰 보지 않았다 */
  private seq: number | null = null;
  /** 아직 서버에 못 보낸 내 변경 (이름 → 값, null = 지움) */
  private pending = new Map<string, unknown>();
  private listeners = new Set<Listener>();
  /** 기록이 바뀔 때마다 (내가 고쳤든 받았든). 사진 목록이 듣는다 */
  private recordListeners = new Set<() => void>();
  private pushTimer: ReturnType<typeof setTimeout> | undefined;
  private pushing: Promise<void> | null = null;
  private pulling: Promise<void> | null = null;
  private paused = false;
  private live: ReturnType<typeof connectLive> | null = null;

  /** 처음 불러오기. 등록 전이면 등록될 때까지 기다린다 */
  async start(): Promise<AccountData> {
    const reach = await whenRegistered();
    this.seq = readSeq();
    this.pending = readPending();
    const cached = loadExisting();
    let data: AccountData;
    if (this.seq !== null && cached) {
      data = cached;
      this.map = withExtra(toRecords(cached), readExtra());
      void this.catchUp();
    } else if (reach === "registered" && (await this.firstSync())) {
      data = fromRecords(this.map);
    } else {
      // 서버에 닿지 못했다: 이 기기 것으로 시작하고, 다음에 닿으면 처음 맞추기를 한다
      data = loadAll();
      this.map = toRecords(data);
    }
    this.watch();
    return data;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** 기록이 바뀌면 알림 (사진 목록용) */
  onRecords(fn: () => void): () => void {
    this.recordListeners.add(fn);
    return () => {
      this.recordListeners.delete(fn);
    };
  }

  /** 이름이 prefix로 시작하는 기록들 */
  records(prefix: string): [string, unknown][] {
    return [...this.map].filter(([k, v]) => k.startsWith(prefix) && v !== null);
  }

  get(key: string): unknown {
    return this.map.get(key) ?? null;
  }

  has(key: string): boolean {
    const v = this.map.get(key);
    return v !== undefined && v !== null;
  }

  /** 계정 데이터 밖의 기록 하나를 고친다 (사진 목록). null이면 지움 */
  setExtra(key: string, value: unknown) {
    if (same(this.map.get(key) ?? null, value)) return;
    this.map = applyRecords(this.map, [{ key, value }]);
    this.pending.set(key, value);
    writePending(this.pending);
    writeExtra(this.map);
    this.emitRecords();
    this.schedulePush();
  }

  private emitRecords() {
    for (const fn of this.recordListeners) fn();
  }

  /** 칸 하나(scope)를 새 기록들로 바꿨다. 이 기기 저장은 부르는 쪽이 이미 했다 */
  record(scope: readonly string[], next: RecordMap) {
    const changes = diffScope(this.map, scope, next);
    if (changes.length === 0) return;
    this.map = applyRecords(this.map, changes);
    for (const c of changes) this.pending.set(c.key, c.value);
    writePending(this.pending);
    this.emitRecords();
    this.schedulePush();
  }

  /**
   * 기록 전부를 새것으로 바꾼다 (백업 불러오기). 새것에 없는 기록은 지움(null)으로 보내서
   * 다른 기기와 서버에서도 지워지게 한다. 이 기기 계정 데이터 저장은 부르는 쪽이 이미 했다.
   */
  replaceAll(next: RecordMap) {
    const changes: RecordChange[] = [];
    for (const [k, v] of this.map)
      if (v !== null && !next.has(k)) changes.push({ key: k, value: null });
    for (const [k, v] of next)
      if (!same(this.map.get(k) ?? null, v)) changes.push({ key: k, value: v });
    if (changes.length === 0) return;
    this.map = applyRecords(this.map, changes);
    for (const c of changes) this.pending.set(c.key, c.value);
    writePending(this.pending);
    writeExtra(this.map);
    const data = fromRecords(this.map);
    for (const fn of this.listeners) fn(data);
    this.emitRecords();
    this.schedulePush();
  }

  // ── 처음 맞추기 ─────────────────────────────────────

  /**
   * 서버에 기록이 있으면 서버 것을 받아 이 기기를 바꾸고, 비어 있으면 이 기기 것을 올린다
   * (먼저 이 기기로 쓰던 데이터를 첫 기기가 서버로 옮긴다). 서버에 닿지 못하면 false.
   */
  private async firstSync(): Promise<boolean> {
    const got = await this.pullAll(0, new Map());
    if (!got.ok) return false;
    if (got.seq > 0) {
      this.map = got.map;
      this.seq = got.seq;
      this.pending.clear();
      writePending(this.pending);
      saveAll(fromRecords(this.map));
      writeExtra(this.map);
      writeSeq(this.seq);
      this.emitRecords();
      return true;
    }
    const local = loadAll();
    this.map = toRecords(local);
    this.pending = new Map(this.map);
    writePending(this.pending);
    this.seq = 0;
    writeSeq(0);
    void this.push();
    return true;
  }

  // ── 보내기 ──────────────────────────────────────────

  private schedulePush() {
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => void this.push(), PUSH_DELAY_MS);
  }

  private push(): Promise<void> {
    this.pushing ??= this.pushLoop().finally(() => {
      this.pushing = null;
    });
    return this.pushing;
  }

  private async pushLoop() {
    if (this.seq === null) {
      // 처음 맞추기를 아직 못 했다
      if (!this.paused) await this.firstSync();
      return;
    }
    while (this.pending.size > 0 && !this.paused) {
      const batch: RecordChange[] = [...this.pending]
        .slice(0, PUSH_LIMIT)
        .map(([key, value]) => ({ key, value }));
      const res = await pushChanges(batch);
      if (!res.ok) return this.failed(res.why);
      for (const c of batch) if (same(this.pending.get(c.key), c.value)) this.pending.delete(c.key);
      writePending(this.pending);
    }
    await this.pull();
  }

  // ── 받기 ────────────────────────────────────────────

  private pull(): Promise<void> {
    this.pulling ??= this.pullOnce().finally(() => {
      this.pulling = null;
    });
    return this.pulling;
  }

  private async pullOnce() {
    if (this.seq === null || this.paused) return;
    const since = this.seq;
    const got = await this.pullAll(since, this.map);
    if (!got.ok) return;
    if (got.seq < since) {
      // 서버 저장소가 새로 만들어졌다 (기록 번호가 줄었다): 이 기기 것을 다시 다 올린다
      this.pending = new Map(this.map);
      writePending(this.pending);
      this.seq = 0;
      writeSeq(0);
      void this.push();
      return;
    }
    const changed = got.changed;
    this.map = got.map;
    this.seq = got.seq;
    writeSeq(this.seq);
    if (changed) {
      const data = fromRecords(this.map);
      saveAll(data);
      writeExtra(this.map);
      for (const fn of this.listeners) fn(data);
      this.emitRecords();
    }
  }

  /** since 뒤의 기록을 다 받는다 (나눠 오면 이어서). 아직 못 보낸 내 변경은 덮지 않는다 */
  private async pullAll(
    since: number,
    start: RecordMap,
  ): Promise<{ ok: true; seq: number; map: RecordMap; changed: boolean } | { ok: false }> {
    let map = start;
    let seq = since;
    let changed = false;
    const keep = new Set(this.pending.keys());
    for (;;) {
      const res = await pullSince(seq);
      if (!res.ok) {
        this.failed(res.why);
        return { ok: false };
      }
      // 내가 보낸 것이 되돌아온 것처럼 값이 같으면 넘긴다
      const fresh = res.value.changes.filter(
        (c) => !keep.has(c.key) && !same(map.get(c.key) ?? null, c.value),
      );
      if (fresh.length) {
        map = applyRecords(map, fresh);
        changed = true;
      }
      seq = res.value.seq;
      if (!res.value.more) return { ok: true, seq, map, changed };
    }
  }

  // ── 지켜보기 ────────────────────────────────────────

  private catchUp() {
    return this.pending.size ? this.push() : this.pull();
  }

  private failed(why: NetFail) {
    if (why === "signed-out" && !this.paused) {
      this.paused = true;
      signedOut();
    }
  }

  private watch() {
    this.live = connectLive({
      onSeq: (seq) => {
        if (this.seq === null || seq > this.seq) void this.catchUp();
      },
      onOpen: () => void this.catchUp(),
      onSignedOut: () => this.failed("signed-out"),
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.live?.poke();
        void this.catchUp();
      }
    });
    window.addEventListener("online", () => void this.catchUp());
    // 기기에서 빠졌다가 다시 등록되면 이어 간다
    onSessionChange((s) => {
      if (s?.device && this.paused) {
        this.paused = false;
        this.live?.poke();
        void this.catchUp();
      }
    });
  }
}

function readSeq(): number | null {
  const raw = localStorage.getItem(SEQ_KEY);
  const n = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
}

function writeSeq(seq: number) {
  localStorage.setItem(SEQ_KEY, String(seq));
}

function readPending(): Map<string, unknown> {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    return new Map(raw ? (JSON.parse(raw) as [string, unknown][]) : []);
  } catch {
    return new Map();
  }
}

function writePending(p: Map<string, unknown>) {
  if (p.size === 0) localStorage.removeItem(PENDING_KEY);
  else localStorage.setItem(PENDING_KEY, JSON.stringify([...p]));
}

/** 계정 데이터로 바꿀 수 없는 기록인지 (사진 목록) */
const isExtra = (key: string) => key.startsWith("photo:");

function readExtra(): [string, unknown][] {
  try {
    const raw = localStorage.getItem(EXTRA_KEY);
    return raw ? (JSON.parse(raw) as [string, unknown][]) : [];
  } catch {
    return [];
  }
}

function writeExtra(map: RecordMap) {
  localStorage.setItem(
    EXTRA_KEY,
    JSON.stringify([...map].filter(([k, v]) => isExtra(k) && v !== null)),
  );
}

function withExtra(map: RecordMap, extra: [string, unknown][]): RecordMap {
  const out = new Map(map);
  for (const [k, v] of extra) out.set(k, v);
  return out;
}
