/** 메신저 움직임 시간(밀리초). 느낌을 바꿀 때는 이 숫자만 고친다. */
export const CHAT_TIMING = {
  /** 보낸 뒤 "1"이 사라지기(읽음)까지 */
  readAfter: 600,
  /** 입력 중 표시를 최소한 보여 주는 시간 */
  typingMin: 1200,
  /** 답장 말풍선이 하나씩 나오는 간격 (C-04) */
  partGap: 900,
  /** 길게 누르기로 보는 시간 */
  longPress: 450,
} as const;
