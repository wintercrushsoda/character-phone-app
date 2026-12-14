/**
 * 가져온 글 읽기. 추출 도구(text-extraction)가 만든 .txt 모양을 알아보고 말마다 나눈다.
 *
 * 파일 모양 (docs: project-files/chat-import/티팟-txt-형식.md)
 *   # 서하 대화 기록
 *   # 추출일: …
 *   # 메시지 수: 128
 *
 *   [서하]
 *   본문 (빈 줄이 들어 있을 수 있음)
 *
 *   [나]
 *   본문
 *
 * 그 모양이 아니면(장기기억 요약을 붙여넣은 글 등) 말을 나누지 않고 글 그대로 둔다.
 */

export interface TalkLine {
  who: "me" | "character";
  text: string;
}

export interface ReadTalk {
  /** 파일 이름 또는 "붙여넣은 글" */
  source: string;
  /** 대화 기록이면 말마다, 아니면 빈 목록 */
  lines: TalkLine[];
  /** 대화 기록에서 알아낸 이름 (모르면 "") */
  characterName: string;
  meName: string;
  /** 캐릭터 이름을 어디서 찾았나: 머리말(제목 줄) · 화자 이름 · 못 찾음 */
  nameFrom: "title" | "speaker" | "";
  /** 대화 기록이 아닐 때 쓰는 글 전체 */
  plain: string;
  /** 글자 수 (빈칸 포함) */
  chars: number;
}

const NAME_LINE = /^\[([^[\]\n]{1,40})\]$/;
const SEPARATOR = /^-{5,}$/;
const TITLE = /^#\s*(.+?)\s*대화 기록\s*$/;

/** 글 하나를 읽는다. 빈 글이면 null */
export function readTalk(source: string, text: string): ReadTalk | null {
  const clean = text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  if (!clean.trim()) return null;
  const rows = clean.split("\n");

  // 맨 앞 "# " 줄들은 머리말
  let start = 0;
  let titleName = "";
  while (start < rows.length && (rows[start]?.startsWith("#") || rows[start]?.trim() === "")) {
    const m = rows[start]?.match(TITLE);
    if (m?.[1] && !titleName) titleName = m[1].trim();
    start++;
  }

  // 가장 많이 나오는 [이름] 두 개만 말의 시작으로 본다 (본문 속 [무언가] 줄과 헷갈리지 않게)
  const counts = new Map<string, number>();
  for (const row of rows.slice(start)) {
    const name = row.trim().match(NAME_LINE)?.[1]?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2);
  const speakers = top.filter(([, n]) => n >= 2).map(([name]) => name);
  if (speakers.length === 0) return plainOf(source, clean, titleName);

  const first = rows
    .slice(start)
    .find((r) => NAME_LINE.test(r.trim()))
    ?.trim()
    .slice(1, -1);
  const characterName = pickCharacter(speakers, titleName, first ?? "");
  const meName = speakers.find((s) => s !== characterName) ?? "";

  const lines: TalkLine[] = [];
  let who: TalkLine["who"] | null = null;
  let body: string[] = [];
  const flush = () => {
    const t = body.join("\n").trim();
    if (who && t) lines.push({ who, text: t });
    body = [];
  };
  for (const row of rows.slice(start)) {
    const name = row.trim().match(NAME_LINE)?.[1]?.trim();
    if (name && speakers.includes(name)) {
      flush();
      who = name === characterName ? "character" : "me";
    } else if (!SEPARATOR.test(row.trim())) body.push(row);
  }
  flush();
  if (lines.length === 0) return plainOf(source, clean, titleName);
  return {
    source,
    lines,
    characterName,
    meName,
    nameFrom: characterName === titleName ? "title" : "speaker",
    plain: "",
    chars: lines.reduce((n, l) => n + l.text.length, 0),
  };
}

/** 누가 캐릭터인지: 제목 이름 → "나"가 아닌 쪽 → 첫 말(첫 인사말은 캐릭터가 한다) */
function pickCharacter(speakers: string[], titleName: string, first: string): string {
  if (titleName && speakers.includes(titleName)) return titleName;
  if (speakers.includes("나")) return speakers.find((s) => s !== "나") ?? speakers[0] ?? "";
  return first || speakers[0] || "";
}

/** 대화 기록 모양이 아닌 글. 머리말 제목이 있으면 그 이름은 남긴다 */
function plainOf(source: string, text: string, titleName: string): ReadTalk {
  const plain = text.trim();
  return {
    source,
    lines: [],
    characterName: titleName,
    meName: "",
    nameFrom: titleName ? "title" : "",
    plain,
    chars: plain.length,
  };
}

/** 여러 글에서 캐릭터 이름 찾기: 머리말에서 먼저, 없으면 화자 이름에서 (시안 N1) */
export function findCharacterName(talks: readonly ReadTalk[]): {
  name: string;
  from: ReadTalk["nameFrom"];
} {
  const t =
    talks.find((x) => x.nameFrom === "title" && x.characterName) ??
    talks.find((x) => x.nameFrom === "speaker" && x.characterName);
  return t ? { name: t.characterName, from: t.nameFrom } : { name: "", from: "" };
}
