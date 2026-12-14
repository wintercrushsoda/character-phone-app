import { withAnd, withObject } from "@core/summary";

const n = (v: number) => v.toLocaleString("ko-KR");

/** 폰 지우기 글귀 (시안 X1·X2). 문구를 고칠 때는 여기만 고친다 */
export const DELETE_COPY = {
  label: "폰 지우기",
  menu: "이 폰 지우기",
  ask: (name: string) => `${withObject(name)} 지울까요?`,
  counts: (pairs: number, photos: number, memos: number) =>
    `페어 ${n(pairs)} · 사진 ${n(photos)}장 · 메모 ${n(memos)}개`,
  scope: "지울 범위",
  phoneOnly: "폰만 지우기",
  phoneOnlyBody: (photos: number, memos: number, pairs: number) =>
    `폰 모양, 사진첩 ${n(photos)}장, 메모 ${n(memos)}개를 지워요. 페어 ${n(pairs)}개와 대화는 남아서 다른 폰에 다시 담을 수 있어요.`,
  withPairs: "페어까지 지우기",
  withPairsBody: (pairs: number, messages: number) =>
    pairs > 0
      ? `이 폰에만 있는 페어 ${n(pairs)}개와 그 대화 ${n(messages)}개도 함께 지워요.`
      : "이 폰에만 있는 페어가 없어요. 담긴 페어는 모두 다른 폰에도 있어서 남아요.",
  shared: (names: string[]) =>
    `${names.map((x) => `${x} × 나`).join(", ")}는 다른 폰에도 담겨 있어서 남겨요.`,
  keepProfiles: "캐릭터와 나(프로필)는 어느 쪽이든 지우지 않아요.",
  backup: "지우기 전에 백업해 두세요",
  backupWhen: (days: number | null) =>
    days === null
      ? "아직 백업한 적이 없어요"
      : days === 0
        ? "마지막 백업 오늘"
        : `마지막 백업 ${days}일 전`,
  backupNow: "지금 백업",
  cancel: "취소",
  next: "다음",
  back: "뒤로",
  cannotUndo: "되돌릴 수 없어요",
  sumPhone: (name: string, photos: number, memos: number) =>
    `${withAnd(name)} 사진 ${n(photos)}장, 메모 ${n(memos)}개를 지워요. 페어와 대화는 남아요.`,
  sumWithPairs: (name: string, photos: number, memos: number, pairs: number, messages: number) =>
    `${withAnd(name)} 사진 ${n(photos)}장, 메모 ${n(memos)}개, 이 폰에만 있는 페어 ${n(pairs)}개와 대화 ${n(messages)}개를 지워요.`,
  typeName: [
    "확인을 위해 폰 이름 ",
    (name: string) => `${withObject(name).slice(name.length)} 적어 주세요`,
  ] as const,
  deletePhone: "폰 지우기",
  deleteWithPairs: (pairs: number) => `폰과 페어 ${n(pairs)}개 지우기`,
  done: (name: string, pairs: number) =>
    pairs > 0
      ? `${withObject(name)} 지웠어요 · 페어 ${n(pairs)}개는 남아 있어요`
      : `${withObject(name)} 지웠어요`,
  /** 폰 카드 길게 누르기(PC 오른쪽 클릭) 메뉴 */
  ctxLabel: (name: string) => `${name} 메뉴`,
  ctxSettings: "폰 설정 열기",
  ctxRename: "이름 바꾸기",
  ctxDecorate: "꾸미기",
  doneWithPairs: (name: string, pairs: number) => `${withAnd(name)} 페어 ${n(pairs)}개를 지웠어요`,
};
