/**
 * 기기 이름 끝 낱말을 읽은 소리에 받침이 있는지 (아이폰·맥·크롬북·크롬은 있음).
 * 한글로 끝나면 그 글자로 본다.
 */
const FINAL_WORDS = ["iPhone", "Mac", "Chromebook", "Chrome"];
function hasFinal(name: string): boolean {
  const last = name.charCodeAt(name.length - 1);
  if (last >= 0xac00 && last <= 0xd7a3) return (last - 0xac00) % 28 !== 0;
  return FINAL_WORDS.some((w) => name.endsWith(w));
}
const withObject = (name: string) => name + (hasFinal(name) ? "을" : "를");
const withSubject = (name: string) => name + (hasFinal(name) ? "이" : "가");

/** 숫자 읽는 소리에 맞춘 "으로/로" (일·삼·육·칠·팔·영은 받침이 있다) */
const ro = (code: string) => ("013678".includes(code.at(-1) ?? "") ? "으로" : "로");

/** 기기 화면 글귀 전부 (시안 E1·E4·E5). 문구를 고칠 때는 이 파일만 고친다. */

/** E1 설치 비밀번호 (첫 설정 1단계) */
export const PASSWORD_COPY = {
  step: "1 / 3",
  title: "설치 비밀번호",
  lead: "처음 설정할 때 정한 비밀번호예요.",
  leadFirst: "넣으면 이 폰이 첫 기기로 등록돼요.",
  leadMore: "넣으면 이 기기가 등록돼요.",
  label: "설치 비밀번호",
  show: "비밀번호 보기",
  hide: "비밀번호 숨기기",
  wrong: "비밀번호가 달라요. 처음 설정할 때 정한 값이에요.",
  forgot: "잊어버렸어요",
  forgotHelp:
    "Cloudflare 대시보드에서 내 Worker → Settings → Variables and Secrets에 INSTALL_PASSWORD라는 이름으로 새 비밀번호를 넣으면, 그 값으로 들어올 수 있어요. 폰과 대화, AI 키는 그대로예요.",
  notSet:
    "비밀번호를 정할 수 있는 30분이 지났어요. Cloudflare에서 다시 배포하면 30분이 새로 열려요. 대시보드의 Variables and Secrets에 INSTALL_PASSWORD를 넣어도 돼요.",
  tooMany: (sec: number) =>
    `여러 번 틀려서 잠깐 잠겼어요. ${Math.max(1, Math.ceil(sec / 60))}분 뒤에 다시 해 주세요.`,
  offline: "서버에 닿지 못했어요. 인터넷을 확인해 주세요.",
  thisDevice: "이 기기",
  first: "첫 기기",
  before: "등록 전",
  done: "등록됨",
  hint: "다른 기기는 나중에 폰 관리 → 메뉴 → 기기에서 QR로 연결해요.",
  joinInstead: "숫자로 연결하기",
  submit: "이 기기 등록",
  checking: "확인 중",
  next: "다음",
} as const;

/** E1을 처음 여는 모드: 아직 비밀번호가 없어서 여기서 정한다 (배포 뒤 30분 안) */
export const PASSWORD_SET_COPY = {
  title: "설치 비밀번호 정하기",
  lead: "이 서버의 비밀번호를 지금 정해요.",
  leadMore: "다른 기기를 등록할 때 이 값을 넣어요.",
  label: "새 비밀번호",
  confirmLabel: "비밀번호 확인",
  placeholder: "8자 이상",
  confirmPlaceholder: "한 번 더",
  mismatch: "두 칸이 달라요. 같은 값을 넣어 주세요.",
  tooShort: (min: number) => `${min}자 이상으로 정해 주세요.`,
  closed: "정할 수 있는 30분이 지났어요. Cloudflare에서 다시 배포하면 30분이 새로 열려요.",
  taken: "다른 곳에서 먼저 비밀번호를 정했어요. 그 비밀번호를 넣어 주세요.",
  left: (min: number) => `배포한 뒤 30분 안에만 정할 수 있어요. ${min}분 남았어요.`,
  submit: "정하고 이 기기 등록",
  checking: "정하는 중",
} as const;

/** E4 기기 */
export const DEVICES_COPY = {
  back: "메뉴로",
  title: "기기",
  lead: "연결한 기기에서 같은 폰과 대화를 이어서 봐요.",
  thisDevice: "이 기기",
  firstDevice: "첫 기기",
  removeAria: (name: string) => `${name} 빼기`,
  note: "기기를 빼면 그 기기에서는 다시 연결해야 써요. 폰과 대화는 그대로 남아요.",
  add: "새 기기 연결",
  close: "닫기",
  qrTitle: "새 기기 연결",
  qrLead: "새 기기 카메라로 찍어 주세요",
  qrAria: "연결 QR 코드",
  noCamera: "카메라가 없으면 주소를 열고 이 숫자를 넣어요",
  codeAria: (code: string) => `연결 숫자 ${code.split("").join(" ")}`,
  waiting: (left: string) => `새 기기를 기다리는 중 · ${left} 남음`,
  askTitle: (name: string) => `${withObject(name)} 연결할까요?`,
  askBody: (label: string, code: string) =>
    `${withSubject(label)} 숫자 ${code}${ro(code)} 연결을 요청했어요. 내가 연 기기가 맞을 때만 연결해 주세요.`,
  deny: "거절",
  allow: "연결",
  allowed: (name: string) => `${withObject(name)} 연결했어요`,
  denied: "거절했어요. 그 기기는 연결되지 않아요",
  expired: "시간이 지나서 닫았어요. 다시 눌러 주세요",
  removeTitle: (name: string) => `${withObject(name)} 뺄까요?`,
  removeBody: "그 기기에서는 다시 연결해야 써요. 폰과 대화는 그대로 남아요.",
  keep: "그대로 두기",
  remove: "빼기",
  removed: (name: string) => `${withObject(name)} 뺐어요`,
  failed: "서버에 닿지 못했어요. 잠시 뒤에 다시 해 주세요",
  justNow: "방금 연결",
} as const;

/** E5 새 기기에서 */
export const JOIN_COPY = {
  title: "기기 연결",
  titleDone: "연결됐어요",
  titleFailed: "연결하지 못했어요",
  leadWait: "원래 기기에서 ‘연결’을 누르면 끝나요.",
  leadType: "숫자를 넣으면 원래 기기에 확인을 보내요.",
  leadDone: "이제 이 기기에서도 같은 폰과 대화를 볼 수 있어요.",
  leadDenied: "원래 기기에서 거절했어요. 다시 하려면 숫자를 새로 넣어 주세요.",
  leadExpired: "시간이 지났어요. 원래 기기에서 새 숫자를 받아 넣어 주세요.",
  matchHint: "원래 기기 화면의 숫자와 같은지 봐 주세요",
  waiting: "원래 기기에서 ‘연결’을 기다리는 중",
  done: "연결됐어요",
  typeLabel: "원래 기기에 뜬 숫자 6자리",
  typeHint: "원래 기기: 폰 관리 → 메뉴 → 기기 → 새 기기 연결",
  wrongCode: "맞는 숫자가 없어요. 원래 기기 화면의 숫자를 다시 봐 주세요.",
  codeBusy: "이 숫자로 이미 다른 기기가 요청했어요. 원래 기기에서 새 숫자를 받아 주세요.",
  tooMany: "여러 번 틀려서 잠깐 잠겼어요. 몇 분 뒤에 다시 해 주세요.",
  offline: "서버에 닿지 못했어요. 인터넷을 확인해 주세요.",
  thisDevice: "이 기기",
  before: "연결 전",
  connected: "연결됨",
  openPhones: "폰 관리 열기",
  typeInstead: "QR 없이 숫자로 넣기",
  cancel: "취소",
  codeAria: (code: string) => `연결 숫자 ${code.split("").join(" ")}`,
} as const;
