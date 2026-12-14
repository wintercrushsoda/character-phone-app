import type { ChatPrompt, Depth } from "@core/ai";
import type { TokenCounts } from "@core/types";

/** AI 한 번 부르기에 넘기는 것 (Claude·Gemini 같은 모양) */
export interface StreamOpts {
  key: string;
  model: string;
  depth: Depth;
  prompt: ChatPrompt;
  signal: AbortSignal;
  onText: (soFar: string) => void;
  /** 다 받은 뒤 AI 회사가 알려 준 실제 사용량. model은 실제로 답한 모델(대신 답한 모델 포함) */
  onUsage?: (model: string, tokens: TokenCounts) => void;
  /** 대화 끝을 캐시에 적을지 (기본 켬). 한 번만 쓰는 요청(요약)은 끈다 */
  cacheTurns?: boolean;
}
