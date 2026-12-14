import { type LastError, scrub } from "@core/diag";

/**
 * 마지막으로 난 오류 하나를 이 기기에 기억한다 (진단 정보, D-07).
 * 저장하기 전에 키처럼 보이는 글을 가려서, 기억된 글에도 키가 남지 않게 한다.
 */
const KEY = "cp-last-error";
const MAX = 300;

export function noteError(where: string, error: unknown) {
  const raw =
    error instanceof Error
      ? `${error.name === "Error" ? "" : `${error.name}: `}${error.message}`
      : String(error);
  const item: LastError = { at: Date.now(), where, message: scrub(raw).slice(0, MAX) };
  try {
    localStorage.setItem(KEY, JSON.stringify(item));
  } catch {
    // 저장 공간이 꽉 찼으면 기억하지 않는다
  }
}

export function readLastError(): LastError | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<LastError> | null;
    if (!v || typeof v.at !== "number" || typeof v.where !== "string") return null;
    return { at: v.at, where: v.where, message: scrub(String(v.message ?? "")).slice(0, MAX) };
  } catch {
    return null;
  }
}

export function clearLastError() {
  localStorage.removeItem(KEY);
}

/** 화면에서 잡지 못한 오류도 기억한다. 시작할 때 한 번 부른다 */
export function trapErrors() {
  window.addEventListener("error", (e) => noteError("화면", e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => noteError("화면", e.reason));
}
