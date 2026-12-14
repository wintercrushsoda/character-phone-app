import type { ProviderId } from "./provider";

/**
 * ② 내 서버에서 AI 키를 서버에 맡길 때 화면과 서버가 주고받는 모양 (A-08).
 * 키 원문은 저장한 뒤로 서버 밖으로 나오지 않는다. 화면은 가린 모양(mask)만 본다.
 */

/** 서버가 AI 요청을 대신 보내는 주소의 앞부분. `/api/ai/claude/v1/messages`처럼 쓴다 */
export const AI_PROXY_BASE = "/api/ai";

export interface AiKeyView {
  /** 서버에 쓸 수 있는 키가 있는지 */
  set: boolean;
  /** 가린 키 ("sk-ant-••••••••a1b2"). 없으면 빈 글자 */
  mask: string;
  updatedAt: number | null;
}

/** GET /api/ai/keys */
export type AiKeysView = Record<ProviderId, AiKeyView>;

/** AI 키 주소에서만 쓰는 오류 이름 */
export type AiApiErrorCode =
  /** 서버에 그 회사 키가 없다 (또는 설치 비밀번호가 바뀌어 열 수 없다) */
  | "no-ai-key"
  /** AI 회사가 키를 받지 않았다 */
  | "ai-key-wrong"
  /** AI 회사에 닿지 못해 키를 확인하지 못했다 */
  | "ai-unreachable";

export const isProviderId = (v: string): v is ProviderId => v === "claude" || v === "gemini";
