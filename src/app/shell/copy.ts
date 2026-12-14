/** 뒤에서 도는 가져오기 알약 글귀 (시안 I3·I4) */
export const BG_PILL = {
  reading: (done: number, total: number) => `대화 읽는 중 ${done}/${total}`,
  left: (sec: number) => (sec <= 60 ? "1분 안쪽 남음" : `약 ${Math.ceil(sec / 60)}분 남음`),
  done: "끝 · 초안 보기",
  stopped: "멈춤 · 이어 하기",
  label: (name: string) => `${name || "대화"} 가져오기 열기`,
};
