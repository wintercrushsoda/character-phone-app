import type { BackupSummary } from "@core/backup";

const num = (n: number) => n.toLocaleString("ko-KR");

/** "12월 2일 오후 9:14" */
export function backupWhen(t: number): string {
  const d = new Date(t);
  const h = d.getHours();
  const ampm = h < 12 ? "오전" : "오후";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${ampm} ${h12}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** 백업 화면 글귀 (시안 B1·B2) */
export const BACKUP_COPY = {
  back: "뒤로",
  title: "백업",
  last: "마지막 백업",
  never: "아직 없어요",
  justNow: "방금 전",
  /** 마지막 백업 날짜. 오늘이면 "방금 전" */
  when: (t: number, now: number) => {
    if (now - t < 60_000) return "방금 전";
    const d = new Date(t);
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  },
  ageTag: (days: number) => `${days}일 지남`,
  counts: (s: BackupSummary) =>
    `폰 ${num(s.phones)} · 캐릭터 ${num(s.characters)} · 메시지 ${num(s.messages)} · 사진 ${num(s.photos)}`,
  export: "파일로 내보내기",
  photosRunning: (n: number) => `사진 ${num(n)}장 담는 중…`,
  fileRunning: "파일 만드는 중…",
  stop: "그만두기",
  saved: "백업 파일을 저장했어요",
  savedWhere: "기기의 다운로드 폴더에 있어요",
  exportFailed: "백업 파일을 만들지 못했어요. 다시 해 주세요",
  import: "파일 불러오기",
  note: "사진까지 한 파일에 담겨서 몇 초 걸려요. AI 키는 백업에 넣지 않아요.",
  moveLabel: "바로 쓰기에서 옮기기",
  moveBody: [
    "바로 쓰기는 이 브라우저에만 저장돼요. 내 서버 버전으로 옮길 때도 이 파일을 써요. 여기서 내보낸 뒤, 내 서버 버전의 백업에서 ",
    "파일 불러오기",
    "를 누르세요.",
  ] as const,

  confirmTitle: "이 백업으로 바꿀까요?",
  backedUpAt: "백업한 날",
  cells: (s: BackupSummary) =>
    [
      [num(s.phones), "폰"],
      [num(s.characters), "캐릭터"],
      [num(s.messages), "메시지"],
      [num(s.photos), "사진"],
    ] as const,
  warnStrong: "지금 데이터를 모두 바꿔요.",
  warnRest: " 이 기기에 있는 폰·대화·사진이 이 백업 내용으로 바뀌고, 되돌릴 수 없어요.",
  exportFirst: "먼저 지금 데이터 내보내기",
  cancel: "취소",
  replace: "바꾸기",
  replacing: "바꾸는 중…",
  replaceFailed: "불러오지 못했어요. 지금 데이터는 그대로 있어요",

  errorTitle: "이 파일은 열 수 없어요",
  errorBody: "캐릭터 폰에서 내보낸 백업 파일인지 확인해 주세요. 지금 데이터는 그대로 있어요.",
  tooNew:
    "더 새 버전의 캐릭터 폰에서 만든 파일이에요. 앱을 새로 고친 뒤 다시 해 주세요. 지금 데이터는 그대로 있어요.",
  close: "닫기",
  otherFile: "다른 파일 고르기",

  doneTitle: "불러오기를 마쳤어요",
  doneBody: "AI 키는 백업에 들어 있지 않아요. 대화를 이어 가려면 키를 다시 넣어 주세요.",
  addKey: "AI 키 넣기",
  later: "나중에",

  nudge: (days: number) => `백업한 지 ${days}일 지났어요`,
  nudgeNever: "아직 백업하지 않았어요",
  nudgeGo: "지금 백업",

  /** 폰 관리 메뉴 줄 값 */
  menuValue: (days: number | null) =>
    days === null ? "안 함" : days === 0 ? "방금" : `${days}일 전`,
} as const;
