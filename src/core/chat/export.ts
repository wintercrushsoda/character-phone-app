import { formatClock, formatLongDate, startOfDay } from "@core/summary";
import type { Message } from "@core/types";

/**
 * 대화 내보내기(C-11)용 글. 날짜가 바뀔 때마다 날짜 줄을 넣고, 한 줄에 한 메시지.
 * 예) "--- 12월 11일 목요일 ---" / "[21:04] 캐릭터: 오늘 뭐 했어?"
 */
export function exportText(
  messages: readonly Message[],
  names: { me: string; character: string; photo: string },
): string {
  const lines: string[] = [];
  let day = -1;
  for (const m of messages) {
    if (startOfDay(m.sentAt) !== day) {
      day = startOfDay(m.sentAt);
      if (lines.length) lines.push("");
      lines.push(`--- ${formatLongDate(m.sentAt)} ---`);
    }
    const who = m.sender === "me" ? names.me : names.character;
    const body = m.photoIds.length ? `(${names.photo}) ${m.text}`.trim() : m.text;
    lines.push(`[${formatClock(m.sentAt)}] ${who}: ${body}`);
  }
  return `${lines.join("\n")}\n`;
}
