import type { Backend } from "./types";

export type { Backend, BackendStatus, CommonPart } from "./types";

/**
 * 입구에 맞는 저장 담당을 만든다.
 * `vite build --mode quick`(바로 쓰기)에서는 아래 조건이 빌드 때 확정돼서 remote 코드가 결과물에 아예 들어가지 않는다.
 */
export async function createBackend(): Promise<Backend> {
  if (import.meta.env.MODE === "quick") {
    const { createLocalBackend } = await import("./local");
    return createLocalBackend();
  }
  const { createRemoteBackend } = await import("./remote");
  return createRemoteBackend();
}
