import type { ChatPrompt, Depth } from "@core/ai";

/**
 * Claude 공식 SDK는 크기가 커서(앱 전체의 절반 이상) 처음 화면을 느리게 한다.
 * 그래서 키를 확인하거나 답장을 받을 때 처음 한 번만 불러온다.
 */
const load = () => import("./claude");

export async function checkClaude(key: string): Promise<void> {
  return (await load()).checkClaude(key);
}

export async function streamClaude(opts: {
  key: string;
  model: string;
  depth: Depth;
  prompt: ChatPrompt;
  signal: AbortSignal;
  onText: (soFar: string) => void;
}): Promise<string> {
  return (await load()).streamClaude(opts);
}
