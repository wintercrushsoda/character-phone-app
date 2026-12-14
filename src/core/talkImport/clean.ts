/**
 * AI에게 보내기 전에 걸러 내기. 롤플레이 대화에는 상태창 코드·표·꾸밈 줄이 많아서
 * 그대로 보내면 글자(=비용)가 크게 늘지만 기억할 내용은 거의 없다.
 * - 코드 묶음(```), HTML 주석·태그, {{매크로}}, 표 줄(| … |), 꾸밈 줄(─ ━ = * - 만 있는 줄)
 * - 같은 문단이 또 나오면 두 번째부터 뺀다 (매번 붙는 안내 문구 등)
 * - 빈칸·빈 줄 줄이기
 */
export function cleanText(text: string, seen: Set<string> = new Set()): string {
  const stripped = text
    .replace(/```[\s\S]*?```/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?[A-Za-z][^<>]*>/g, "")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .split("\n")
    .filter((row) => {
      const t = row.trim();
      if (/^\|.*\|$/.test(t)) return false;
      if (t && /^[\s─━═=*\-_~·•.]+$/.test(t)) return false;
      return true;
    })
    .map((row) => row.replace(/[ \t ]+/g, " ").trimEnd())
    .join("\n");
  const paragraphs = stripped.split(/\n{2,}/).map((p) => p.trim());
  const kept: string[] = [];
  for (const p of paragraphs) {
    if (!p) continue;
    // 짧은 말("응", "알았어")은 겹쳐도 남긴다. 긴 문단만 겹침을 본다
    if (p.length >= 40) {
      if (seen.has(p)) continue;
      seen.add(p);
    }
    kept.push(p);
  }
  return kept.join("\n\n");
}
