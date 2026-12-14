/** 지원하는 AI 회사 */
export type ProviderId = "claude" | "gemini";

export interface ModelOption {
  /** API에 보내는 모델 이름 */
  id: string;
  /** 설정 화면에 보이는 이름 */
  label: string;
}

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  /** API 키를 발급받는 페이지. 설정 화면에서 바로 연결한다. */
  keyPageUrl: string;
  /** 사용 한도·결제를 확인하는 페이지. 한도 오류 안내에서 연결한다. */
  limitPageUrl: string;
  /** 정해 둔 모델 목록. 비어 있으면 키를 넣은 뒤 그 회사에서 받아 온 목록을 쓴다. */
  models: ModelOption[];
  defaultModelId: string;
}

/** 생각 깊이 (A-03). 끔 = 가장 짧게 생각하고 바로 답하기 */
export type Depth = "off" | "normal" | "deep";

/** 직접 입력한 모델을 고른 상태 */
export const CUSTOM_MODEL = "custom";

/**
 * 이 기기에 저장하는 AI 설정 (A-01~A-03). 회사마다 키·모델을 따로 기억한다.
 * 키는 서버로 보내지 않는다 (결정 0012).
 */
export interface AiSettings {
  provider: ProviderId;
  keys: Record<ProviderId, string>;
  /** 고른 모델. CUSTOM_MODEL이면 custom의 이름을 쓴다 */
  model: Record<ProviderId, string>;
  custom: Record<ProviderId, string>;
  depth: Depth;
  /** 키를 확인할 때 회사에서 받아 온 모델 목록 (정해 둔 목록이 없는 회사만) */
  fetched: Record<ProviderId, ModelOption[]>;
}

/**
 * 답장을 받지 못한 까닭 (A-06). 화면은 이 종류만 보고 안내 문구를 고른다.
 * nokey 키 없음 · key 키 틀림 · limit 한도 · busy AI가 바쁨 · offline 인터넷 끊김
 * · refused AI가 답하지 않음 · budget 내가 정한 비용 한도에 닿아 멈춤 · other 그 밖
 */
export type AiErrorKind =
  | "nokey"
  | "key"
  | "limit"
  | "busy"
  | "offline"
  | "refused"
  | "budget"
  | "other";

export class AiError extends Error {
  constructor(readonly kind: AiErrorKind) {
    super(kind);
    this.name = "AiError";
  }
}

/** 몰랐던 오류는 other로 */
export function errorKindOf(e: unknown): AiErrorKind {
  return e instanceof AiError ? e.kind : "other";
}

/** HTTP 상태 번호로 오류 종류를 정한다 (회사마다 같은 뜻으로 쓰는 번호) */
export function kindFromStatus(status: number): AiErrorKind {
  if (status === 401 || status === 403) return "key";
  if (status === 402 || status === 429) return "limit";
  if (status >= 500) return "busy";
  return "other";
}
