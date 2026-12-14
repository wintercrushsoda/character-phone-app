import type { AiErrorKind } from "@core/ai";
import { withAnd, withObject, withSubject } from "@core/summary";

/**
 * 메신저 화면 글귀 전부. 문구를 고칠 때는 이 파일만 고친다.
 * (참고 앱 문구를 옮기지 않고 새로 쓴 글이다)
 */
export const COPY = {
  title: "메신저",
  friendCount: (n: number) => `친구 ${n}`,
  friendHint: "친구는 이 폰에 담긴 캐릭터예요. 담기·빼기는 폰 관리에서 해요.",
  noFriends: "아직 친구가 없어요",
  roomCount: (n: number) => `대화방 ${n}`,
  noMessages: "아직 대화가 없어요",
  photo: "사진",
  me: "나",

  defaultRoom: "기본 대화방",
  newRoom: "새 대화방",
  roomsTitle: (name: string) => `${withAnd(name)}의 대화방`,
  roomsCount: (n: number) => `${n}개`,

  placeholder: "메시지 보내기",
  send: "보내기",
  stop: "답장 멈추기",
  sendPhoto: "사진 보내기",
  photoSub: "이 폰의 사진첩",
  photoPick: "보낼 사진",
  photoItem: (i: number, on: boolean) => `사진 ${i}${on ? ", 고름" : ""}`,
  otherAlbum: "다른 앨범에서",
  photoSend: "보내기",
  photoHint: (name: string) =>
    `${withSubject(name)} 사진을 보고 답해요. 보낸 사진은 사진첩에도 남아요.`,
  photoEmpty: "사진첩에 사진이 없어요. 다른 앨범에서 골라 보세요.",
  photoFailed: "이 사진은 열 수 없어요",
  back: "친구 목록으로",
  openRooms: (room: string) => `대화방 목록 열기. 지금 ${room}`,
  typing: (name: string) => `${name}, 입력하고 있어요`,
  log: (name: string) => `${withAnd(name)}의 대화`,
  dayHint: (label: string) => `${label}, 누르면 달력이 열려요`,
  bubbleHint: "길게 누르면 메뉴",
  messageMenu: "메시지 메뉴",
  roomMore: (room: string) => `${room} 더 보기`,
  roomOpen: (room: string, current: boolean) => `${room}${current ? ", 지금 대화방" : ""} 열기`,
  unreadBadge: (n: number) => `안 읽은 메시지 ${n}개`,

  copied: "복사했어요",
  deleted: "메시지 하나를 지웠어요",
  stopped: "답장을 멈췄어요",
  stoppedKept: "답장을 멈췄어요. 받은 데까지는 남아요",
  exported: "대화를 파일로 저장했어요",

  // 대화방 이름 바꾸기 (시안 F5)
  rename: "이름 바꾸기",
  renameLabel: "대화방 이름 바꾸기",
  renameField: "대화방 이름",
  renameEmpty: "비워 두면 기본 대화방이 돼요",
  renameClear: "이름 모두 지우기",
  renameCount: (n: number, max: number) => `${n} / ${max}`,
  renameDone: "이름을 바꿨어요",
  toRooms: "대화방 목록으로",
  save: "저장",
  cancel: "취소",

  // 대화방 비우기·지우기 확인 (시안 F6)
  clearLabel: "대화방 비우기 확인",
  deleteLabel: "대화방 지우기 확인",
  clearTitle: (room: string) => `‘${room}’${withObject(room).slice(room.length)} 비울까요?`,
  clearBody: (n: number, name: string) =>
    `메시지 ${n}개가 모두 지워지고, ${name}의 첫 인사부터 다시 시작해요. 대화방 이름은 남아요.`,
  clearBodyNoGreeting: (n: number) => `메시지 ${n}개가 모두 지워져요. 대화방 이름은 남아요.`,
  deleteTitle: (room: string) => `‘${room}’ 대화방을 지울까요?`,
  deleteBody: (n: number) => `대화방과 메시지 ${n}개가 모두 지워져요. 되돌릴 수 없어요.`,
  exportFirst: "대화 먼저 내보내기",
  clear: "비우기",
  delete: "지우기",
  cleared: "대화방을 비웠어요",
  roomDeleted: "대화방을 지웠어요",
  onlyRoom: "대화방이 하나뿐이면 지울 수 없어요",

  // 날짜로 가기 (시안 F7)
  jumpTitle: "날짜로 가기",
  jumpSub: (room: string, month: number) => `${room} · ${month}월`,
  jumpHint: "점이 있는 날은 이 대화방에서 얘기한 날이에요. 누르면 그날 대화로 가요.",
  jumpDay: (month: number, day: number, today: boolean, n: number) =>
    `${month}월 ${day}일${today ? " 오늘" : ""}, ${n ? `메시지 ${n}개` : "대화 없음"}`,
  weekdays: ["월", "화", "수", "목", "금", "토", "일"],
  close: "닫기",
  /** 비용 한도에 닿아 멈췄을 때 머리 밑 얇은 줄 (시안 C1) */
  spendStop: "한도에 닿아 AI 답장을 멈췄어요. 보낸 말은 저장돼요.",
  spendChange: "한도 바꾸기",
} as const;

/**
 * 답장을 받지 못했을 때 대화 사이에 뜨는 안내 카드 (A-06, 시안 G3). sub는 옆 버튼 이름 (없으면 다시 보내기만)
 */
export const AI_ERROR: Record<AiErrorKind, { title: string; body: string; sub: string }> = {
  nokey: {
    title: "AI 설정이 아직 없어요",
    body: "AI 설정에서 키를 넣으면 캐릭터가 답장해요.",
    sub: "AI 설정",
  },
  key: {
    title: "키가 맞지 않아요",
    body: "키가 바뀌었거나 지워졌을 수 있어요. AI 설정에서 다시 넣어 주세요.",
    sub: "AI 설정",
  },
  limit: {
    title: "AI 사용 한도에 닿았어요",
    body: "AI 회사에서 정한 양을 다 썼어요. 한도를 늘리거나 잠시 뒤에 다시 보내 주세요.",
    sub: "한도 확인",
  },
  busy: {
    title: "AI가 지금 바빠요",
    body: "사람이 몰려서 답하지 못했어요. 잠시 뒤에 다시 보내 주세요.",
    sub: "",
  },
  offline: {
    title: "인터넷이 끊겼어요",
    body: "연결을 확인한 뒤 다시 보내 주세요. 보낸 말은 그대로 남아 있어요.",
    sub: "",
  },
  refused: {
    title: "AI가 답하지 않았어요",
    body: "이 대화에는 답장을 만들지 못했어요. 말을 바꿔서 다시 보내 보세요.",
    sub: "",
  },
  // 대화방에서는 카드 대신 머리 밑 얇은 줄(SpendStopBar)로 알린다 (시안 C1)
  budget: {
    title: "AI 한도에 닿아 답장을 멈췄어요",
    body: "보낸 말은 저장돼요. 설정 → AI 사용량에서 한도를 바꿀 수 있어요.",
    sub: "",
  },
  other: {
    title: "답장을 받지 못했어요",
    body: "잠시 뒤에 다시 보내 주세요. 계속되면 AI 설정을 확인해 주세요.",
    sub: "AI 설정",
  },
};

export const RETRY = "다시 보내기";

/** 대화방 이름. 비어 있으면 기본 대화방 */
export const roomTitle = (title: string) => title || COPY.defaultRoom;
