/** 비용 한도 배너 글귀 (시안 C1). 문구를 고칠 때는 이 파일만 고친다 */
export const SPEND_COPY = {
  app: "캐릭터 폰",
  now: "지금",
  close: "닫기",
  per: { day: "오늘", month: "이번 달" },
  nearTitle: (per: string) => `${per} AI 한도의 80%를 썼어요`,
  nearBody: (cap: string, used: string) =>
    `한도 ${cap} 중 ${used}을 썼어요. 대화는 그대로 이어져요.`,
  warnTitle: (per: string) => `${per} AI 한도에 닿았어요`,
  warnBody: "알림만 받기로 해서 대화는 계속돼요. 설정 → AI 사용량에서 바꿔요.",
  stopTitle: "AI 한도에 닿아 답장을 멈췄어요",
  stopBody: (period: "day" | "month") =>
    `${period === "day" ? "내일" : "다음 달 1일에"} 다시 답장해요. 지금 바로 이어 가려면 한도를 올려 주세요.`,
} as const;
