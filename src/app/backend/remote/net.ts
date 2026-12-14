import type { PullView, PushView, RecordChange } from "@core/sync";

/** 서버에 닿지 못함 · 등록 안 된 기기 · 그 밖의 실패 */
export type NetFail = "offline" | "signed-out" | "failed";
export type Net<T> = { ok: true; value: T } | { ok: false; why: NetFail };

async function call<T>(path: string, init?: RequestInit): Promise<Net<T>> {
  try {
    const res = await fetch(path, { credentials: "same-origin", ...init });
    if (res.status === 401) return { ok: false, why: "signed-out" };
    if (!res.ok) return { ok: false, why: "failed" };
    return { ok: true, value: (await res.json()) as T };
  } catch {
    return { ok: false, why: "offline" };
  }
}

export const pullSince = (seq: number) => call<PullView>(`/api/sync?since=${seq}`);

export const pushChanges = (changes: RecordChange[]) =>
  call<PushView>("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ changes }),
  });
