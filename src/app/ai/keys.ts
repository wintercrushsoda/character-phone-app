import { AiError, type AiKeysView, maskKey, type ProviderId } from "@core/ai";
import { useEffect, useSyncExternalStore } from "react";
import { checkGemini } from "./gemini";
import { checkClaude } from "./lazy";
import { SERVER_KEY_PLACEHOLDER, SERVER_MODE } from "./mode";
import { getAiSettings, updateAiSettings, useAiSettings } from "./settings";

/**
 * AI 키를 어디에 두는지 한 곳에서 정한다 (mode.ts 참고).
 * 화면은 키 원문을 몰라도 되게 상태(있음/가린 모양)만 본다.
 */

/** 화면이 보는 키 상태 (회사마다) */
export interface KeyState {
  set: boolean;
  /** 가린 키. 없으면 빈 글자 */
  mask: string;
}

export type KeyStates = Record<ProviderId, KeyState>;

const EMPTY: KeyStates = { claude: { set: false, mask: "" }, gemini: { set: false, mask: "" } };

// ── 서버에 둔 키의 상태 (서버 모드만) ──────────────────────────
let server: KeyStates = EMPTY;
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const notify = () => {
  for (const fn of listeners) fn();
};

async function loadServerKeys(): Promise<void> {
  try {
    const res = await fetch("/api/ai/keys");
    if (!res.ok) return;
    const body = (await res.json()) as { keys?: AiKeysView };
    if (body.keys) {
      server = {
        claude: { set: body.keys.claude.set, mask: body.keys.claude.mask },
        gemini: { set: body.keys.gemini.set, mask: body.keys.gemini.mask },
      };
      notify();
    }
  } catch {
    // 서버에 닿지 못하면 키 없음으로 둔다. 다음에 화면을 열 때 다시 묻는다
  }
}

function ensureLoaded() {
  if (!loaded) loaded = loadServerKeys().finally(() => setTimeout(() => (loaded = null), 30_000));
  return loaded;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** 지금 쓸 수 있는 키인지 (답장 보내기 전에 본다) */
export async function hasKey(p: ProviderId): Promise<boolean> {
  if (!SERVER_MODE) return getAiSettings().keys[p].trim() !== "";
  await ensureLoaded();
  return server[p].set;
}

/** 화면에서 키 상태 읽기. 서버 모드면 처음 열 때 서버에 묻는다 */
export function useAiKeys(): KeyStates {
  const s = useAiSettings();
  const fromServer = useSyncExternalStore(subscribe, () => server);
  useEffect(() => {
    if (SERVER_MODE) void ensureLoaded();
  }, []);
  if (SERVER_MODE) return fromServer;
  const local = (p: ProviderId): KeyState => {
    const k = s.keys[p].trim();
    return { set: k !== "", mask: k ? maskKey(k) : "" };
  };
  return { claude: local("claude"), gemini: local("gemini") };
}

/** 서버 답의 오류 이름 → 화면 안내 종류 */
function kindOfServerError(status: number, error: unknown) {
  if (error === "ai-key-wrong") return "key" as const;
  if (error === "ai-unreachable") return "busy" as const;
  if (status === 0) return "offline" as const;
  return "other" as const;
}

/**
 * 키를 확인하고 저장한다 (A-05). 틀리면 AiError를 던진다.
 * Gemini는 쓸 수 있는 모델 목록도 받아 와서 설정에 넣는다.
 */
export async function saveAiKey(p: ProviderId, raw: string): Promise<void> {
  const key = raw.trim();
  if (!SERVER_MODE) {
    if (p === "claude") {
      await checkClaude(key);
      updateAiSettings((x) => ({ ...x, keys: { ...x.keys, [p]: key } }));
    } else {
      const models = await checkGemini(key);
      updateAiSettings((x) => ({
        ...x,
        keys: { ...x.keys, [p]: key },
        fetched: { ...x.fetched, [p]: models },
      }));
    }
    return;
  }
  let res: Response;
  try {
    res = await fetch(`/api/ai/keys/${p}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key }),
    });
  } catch {
    throw new AiError("offline");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    throw new AiError(kindOfServerError(res.status, body?.error));
  }
  server = { ...server, [p]: { set: true, mask: maskKey(key) } };
  // 예전에 이 기기에 저장했던 키가 있으면 지운다 (키는 서버 한 곳에만)
  updateAiSettings((x) => ({ ...x, keys: { ...x.keys, [p]: "" } }));
  notify();
  if (p === "gemini") {
    const models = await checkGemini(SERVER_KEY_PLACEHOLDER).catch(() => []);
    updateAiSettings((x) => ({ ...x, fetched: { ...x.fetched, gemini: models } }));
  }
}
