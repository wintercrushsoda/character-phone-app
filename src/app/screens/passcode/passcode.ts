/** 잠금 암호는 숫자 네 자리. 화면 가리개일 뿐 보안 기능이 아니다 (core/types/phone.ts). */
export const PASSCODE_LENGTH = 4;

/** 숫자 하나를 더한다. 이미 다 찼으면 그대로 */
export function addDigit(code: string, digit: string): string {
  return code.length >= PASSCODE_LENGTH ? code : code + digit;
}

/** 입력: 다 채웠을 때 맞았는지 */
export function checkEntry(code: string, passcode: string): "typing" | "ok" | "wrong" {
  if (code.length < PASSCODE_LENGTH) return "typing";
  return code === passcode ? "ok" : "wrong";
}

export type SetupStep = "first" | "again" | "done";

/**
 * 정하기: 네 자리를 다 넣었을 때 다음 단계.
 * 처음 → 한 번 더 → (같으면) 다 정함 / (다르면) 처음부터
 */
export function nextSetup(
  step: SetupStep,
  first: string,
  code: string,
): { step: SetupStep; first: string; mismatch: boolean } {
  if (step === "first") return { step: "again", first: code, mismatch: false };
  if (step === "again" && code === first) return { step: "done", first, mismatch: false };
  return { step: "first", first: "", mismatch: true };
}
