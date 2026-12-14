import { PROVIDERS } from "./models";
import {
  type AiSettings,
  CUSTOM_MODEL,
  type Depth,
  type ModelOption,
  type ProviderId,
} from "./provider";

const IDS: ProviderId[] = ["claude", "gemini"];
const DEPTHS: Depth[] = ["off", "normal", "deep"];

export const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: "claude",
  keys: { claude: "", gemini: "" },
  model: { claude: PROVIDERS.claude.defaultModelId, gemini: "" },
  custom: { claude: "", gemini: "" },
  depth: "normal",
  fetched: { claude: [], gemini: [] },
};

/**
 * 기본값으로 되돌리기 (D-09): 모델·직접 입력·생각 깊이만 처음으로.
 * 키와 고른 회사는 그대로 둔다. 회사를 바꾸면 키가 있는 회사를 두고 답장이 멈출 수 있어서다.
 */
export function resetAiChoices(s: AiSettings): AiSettings {
  const d = DEFAULT_AI_SETTINGS;
  return { ...s, model: { ...d.model }, custom: { ...d.custom }, depth: d.depth };
}

/** 그 회사에서 고를 수 있는 모델 (정해 둔 목록, 없으면 받아 온 목록) */
export function modelsOf(s: AiSettings, p: ProviderId): ModelOption[] {
  const fixed = PROVIDERS[p].models;
  return fixed.length > 0 ? fixed : s.fetched[p];
}

/**
 * 고른 모델 칸 (목록의 id 또는 CUSTOM_MODEL).
 * 고른 적이 없거나 목록에서 사라졌으면 목록의 첫 번째(기본), 목록이 없으면 직접 입력.
 */
export function pickedModel(s: AiSettings, p: ProviderId): string {
  const list = modelsOf(s, p);
  const picked = s.model[p];
  if (picked === CUSTOM_MODEL) return CUSTOM_MODEL;
  if (list.some((m) => m.id === picked)) return picked;
  const fallback = PROVIDERS[p].defaultModelId || list[0]?.id;
  return fallback && list.some((m) => m.id === fallback) ? fallback : CUSTOM_MODEL;
}

/** 실제로 API에 보낼 모델 이름. 비어 있으면 아직 못 보낸다 */
export function modelToSend(s: AiSettings, p: ProviderId = s.provider): string {
  const picked = pickedModel(s, p);
  return picked === CUSTOM_MODEL ? s.custom[p].trim() : picked;
}

/** 설정에 보이는 기본 표시 모델 (목록의 첫 번째 또는 정해 둔 기본) */
export function defaultModelOf(s: AiSettings, p: ProviderId): string {
  return PROVIDERS[p].defaultModelId || modelsOf(s, p)[0]?.id || "";
}

/** 저장한 키는 앞 몇 글자와 끝 네 자리만 보여 준다: "sk-ant-••••••••a1b2" */
export function maskKey(key: string): string {
  const k = key.trim();
  if (k.length <= 8) return "••••••••";
  const head = /^[A-Za-z]+-[A-Za-z]+-/.exec(k)?.[0] ?? k.slice(0, 4);
  return `${head}••••••••${k.slice(-4)}`;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown) => (typeof v === "string" ? v : "");

function models(v: unknown): ModelOption[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((m) =>
    isRecord(m) && typeof m.id === "string" && typeof m.label === "string"
      ? [{ id: m.id, label: m.label }]
      : [],
  );
}

/** 저장해 둔 글을 설정으로 되살린다. 모양이 틀린 칸은 기본값으로 */
export function parseAiSettings(text: string | null): AiSettings {
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : null;
  } catch {
    raw = null;
  }
  if (!isRecord(raw)) return DEFAULT_AI_SETTINGS;
  const per = <T>(field: string, read: (v: unknown) => T, base: Record<ProviderId, T>) => {
    const v = raw[field];
    const out = { ...base };
    if (isRecord(v)) for (const id of IDS) if (id in v) out[id] = read(v[id]);
    return out;
  };
  const d = DEFAULT_AI_SETTINGS;
  return {
    provider: IDS.includes(raw.provider as ProviderId) ? (raw.provider as ProviderId) : d.provider,
    keys: per("keys", str, d.keys),
    model: per("model", str, d.model),
    custom: per("custom", str, d.custom),
    depth: DEPTHS.includes(raw.depth as Depth) ? (raw.depth as Depth) : d.depth,
    fetched: per("fetched", models, d.fetched),
  };
}
