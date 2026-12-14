import type { PairId } from "./ids";

/**
 * AI 사용량을 남기는 일의 종류.
 * reply 답장 · firstTalk 먼저 톡 · memo 메모 한마디 · recap 지난 대화 요약 · import 대화 가져오기 분석
 */
export type UsageKind = "reply" | "firstTalk" | "memo" | "recap" | "import";

/** AI 회사가 돌려준 실제 토큰 수 (한 번 또는 여러 번을 더한 값) */
export interface TokenCounts {
  /** 캐시를 거치지 않고 읽은 입력 */
  input: number;
  /** 캐시에 새로 적은 입력 (5분 보관) */
  cacheWrite: number;
  /** 캐시에 새로 적은 입력 (1시간 보관, 값이 더 비싸다) */
  cacheWrite1h: number;
  /** 캐시에서 싸게 다시 읽은 입력 */
  cacheRead: number;
  /** 답 글 + 생각한 양 */
  output: number;
}

/** 하루·페어·모델·종류 하나의 합계 줄 */
export interface UsageRow extends TokenCounts {
  kind: UsageKind;
  provider: string;
  model: string;
  /** AI를 부른 횟수 */
  calls: number;
  /** 어림 비용(달러). 가격을 모르는 모델이 한 번이라도 섞이면 그 몫은 빠지고 unpriced가 는다 */
  dollars: number;
  /** 가격을 몰라 비용에 넣지 못한 횟수 */
  unpriced: number;
}

/**
 * 하루 × 페어 하나의 사용량 (동기화 기록 하나). day는 이 사람 시간대의 날짜 "2026-12-14".
 * 페어와 상관없는 사용(가져오기 등)은 pairId가 null.
 */
export interface UsageDay {
  day: string;
  pairId: PairId | null;
  rows: UsageRow[];
  updatedAt: number;
}

/**
 * 비용 한도 (계정 하나에 하나). 한도에 가까워지면 알리고, 고르면 닿았을 때 AI 부르기를 멈춘다.
 */
export interface SpendLimit {
  on: boolean;
  period: "day" | "month";
  /** 무엇으로 세나: usd 달러 · tokens 토큰 수 (Gemini처럼 가격을 모를 때) */
  unit: "usd" | "tokens";
  /** 한도 금액 (달러, unit이 usd일 때) */
  dollars: number;
  /** 한도 토큰 수 (unit이 tokens일 때) */
  tokens: number;
  /** 닿았을 때: warn 알리기만 · stop 멈추기 */
  atLimit: "warn" | "stop";
  updatedAt: number;
}
