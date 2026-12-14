import type { AiErrorKind } from "@core/ai";

/** 메모 화면 글귀 전부 (시안 X2) */
export const COPY = {
  title: "메모",
  count: (n: number) => `메모 ${n}`,
  newMemo: "새 메모",
  empty: "메모가 없어요",
  emptyAction: "새 메모",
  noBody: "내용 없음",
  untitled: "새 메모",
  toList: "메모 목록으로",
  remove: "이 메모 지우기",
  done: "완료",
  titleField: "메모 제목",
  titlePlaceholder: "제목",
  bodyField: "메모 내용",
  bodyPlaceholder: "내용을 적어 보세요",
  newHint: "새 메모",
  saved: "메모를 저장했어요",
  removeTitle: "이 메모를 지울까요?",
  removeBody: "지운 메모는 되돌릴 수 없어요.",
  removeYes: "지우기",
  cancel: "취소",
  removed: "메모를 지웠어요",

  // 캐릭터에게 보여 주기 (X-03)
  show: (name: string) => `${name}에게 보여 주기`,
  showAgain: "다시 보여 주기",
  noteTitle: (name: string) => `${name}의 한마디`,
  reading: (name: string) => `${name}, 읽고 있어요`,
  writeFirst: "메모를 먼저 써 주세요",
  noFriend: "이 폰에 담긴 친구가 없어요",
} as const;

/** 한마디를 받지 못했을 때 짧은 안내 */
export const NOTE_ERROR: Record<AiErrorKind, string> = {
  nokey: "AI 설정이 아직 없어요. 폰 관리 → AI 설정에서 키를 넣어 주세요",
  key: "AI 키가 맞지 않아요. AI 설정을 확인해 주세요",
  limit: "AI 사용 한도에 닿았어요",
  busy: "AI가 지금 바빠요. 잠시 뒤에 다시 해 주세요",
  offline: "인터넷이 끊겼어요",
  refused: "AI가 답하지 않았어요",
  budget: "AI 한도에 닿아 쉬고 있어요",
  other: "한마디를 받지 못했어요. 잠시 뒤에 다시 해 주세요",
};
