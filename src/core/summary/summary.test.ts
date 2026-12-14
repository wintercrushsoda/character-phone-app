import { createSampleData } from "@core/sample";
import { describe, expect, it } from "vitest";
import { pairLabelOf, summarizePhone } from "./summary";

const now = new Date(2026, 11, 11, 21, 4).getTime();
let n = 0;
const data = createSampleData(now, () => `id${n++}`, ["서하", "도윤", "리아"]);

describe("폰 요약", () => {
  it("안 읽은 메시지 중 가장 최근 것이 맨 위 알림", () => {
    const phone = data.phones[0];
    if (!phone) throw new Error("예시 폰이 없어요");
    const s = summarizePhone(data, phone, now);
    expect(s.pairCount).toBe(1);
    expect(s.togetherLabel).toBe("서하와 함께한 지");
    expect(s.days).toBe(214);
    expect(s.unread).toBe(2);
    expect(s.notice).toMatchObject({
      name: "서하",
      initial: "서",
      text: "오늘 뭐 했어?",
      ago: "3분 전",
      more: 1,
    });
    expect(s.todayCount).toBe(4);
  });

  it("안 읽은 메시지가 없으면 알림도 없다", () => {
    const phone = data.phones[1];
    if (!phone) throw new Error("예시 폰이 없어요");
    const s = summarizePhone(data, phone, now);
    expect(s.togetherLabel).toBe("도윤과 함께한 지");
    expect(s.unread).toBe(0);
    expect(s.notice).toBeNull();
  });

  it("지운 메시지는 세지 않는다", () => {
    const phone = data.phones[0];
    if (!phone) throw new Error("예시 폰이 없어요");
    const changed = {
      ...data,
      messages: data.messages.map((m) =>
        m.text === "오늘 뭐 했어?" ? { ...m, deleted: true } : m,
      ),
    };
    const s = summarizePhone(changed, phone, now);
    expect(s.unread).toBe(1);
    expect(s.notice?.text).toBe("나 방금 집 도착했어");
  });
});

describe("pairLabelOf (폰 목록 이름 밑 한 줄)", () => {
  it("페어 하나면 캐릭터 × 나", () => {
    expect(pairLabelOf("서하", "나", 1)).toBe("서하 × 나");
  });
  it("둘 이상이면 외 n", () => {
    expect(pairLabelOf("서하", "나", 3)).toBe("서하 × 나 외 2");
  });
  it("없으면 아직 페어 없음", () => {
    expect(pairLabelOf(undefined, undefined, 0)).toBe("아직 페어 없음");
  });
});
