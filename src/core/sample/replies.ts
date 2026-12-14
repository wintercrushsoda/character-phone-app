import type { ReplySource } from "@core/chat";

/**
 * 예시 답장. AI 없이 메신저를 시험할 때 끼워 쓴다 (테스트·화면 미리 보기).
 * 차례대로 돌려주고, 빈 줄로 나뉜 곳마다 말풍선이 따로 나온다.
 */
const LINES = [
  "헐 진짜? 고생했다\n\n떨렸을 텐데 끝까지 해낸 거 멋있어\n\n오늘은 일찍 쉬어",
  "오 그랬구나\n\n더 얘기해 줘. 듣고 있어",
  "ㅋㅋ 그게 뭐야\n\n나 지금 혼자 웃고 있어",
  "음 잠깐만 생각해 볼게\n\n근데 너는 어떻게 하고 싶은데?",
  "그럼 같이 고민해 보자\n\n따뜻한 국물 어때? 오늘 좀 쌀쌀하던데",
];

export function createSampleReplySource(): ReplySource {
  let turn = 0;
  return {
    async reply() {
      const text = LINES[turn % LINES.length] ?? "";
      turn++;
      return text;
    },
  };
}
