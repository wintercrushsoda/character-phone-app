import type { TalkRange } from "@core/talkImport";
import type { PickedFile } from "./ImportTalk";

/**
 * 분석 중인 가져오기를 이 브라우저(IndexedDB)에 잠깐 남긴다 (시안 I3·I4 "탭을 닫으면 멈췄다가, 다시 열면 이어서").
 * 넣은 대화가 수 MB일 수 있어 localStorage 대신 IndexedDB에 둔다. 끝나거나 그만두면 지운다.
 * 이 기기 밖으로는 나가지 않는다.
 */
export interface SavedImport {
  target: string;
  href: string;
  name: string;
  files: PickedFile[];
  paste: string;
  range: TalkRange | null;
  model: string;
}

const DB_NAME = "cp-import";
const STORE = "jobs";
const PROGRESS = "cp.importProgress";

let opening: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "target" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const req = fn(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const saveImport = (r: SavedImport) => run("readwrite", (s) => s.put(r)).catch(() => {});

export const removeImport = (target: string) => {
  saveProgress(target, null);
  return run("readwrite", (s) => s.delete(target)).catch(() => {});
};

export const loadImports = () =>
  run<SavedImport[]>("readonly", (s) => s.getAll()).catch(() => [] as SavedImport[]);

/** 읽은 묶음 수 (자주 바뀌어서 작은 칸에 따로) */
export function saveProgress(target: string, p: { done: number; total: number } | null) {
  try {
    const all = JSON.parse(localStorage.getItem(PROGRESS) ?? "{}") as Record<string, unknown>;
    if (p) all[target] = p;
    else delete all[target];
    localStorage.setItem(PROGRESS, JSON.stringify(all));
  } catch {
    // 저장이 막혀도 이어 하기는 된다 (숫자만 못 보여 준다)
  }
}

export function loadProgress(target: string): { done: number; total: number } | null {
  try {
    const p = (JSON.parse(localStorage.getItem(PROGRESS) ?? "{}") as Record<string, unknown>)[
      target
    ];
    if (p && typeof p === "object" && "done" in p && "total" in p)
      return p as { done: number; total: number };
  } catch {
    // 없음
  }
  return null;
}
