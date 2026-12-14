import { parseDraft, type TalkDraft } from "@core/talkImport";

/**
 * 가져오기 1차 메모 보관함 (이 브라우저에만). 탭을 닫아 분석이 멈춰도 읽은 묶음의 메모는 남아서,
 * 같은 파일을 다시 넣으면 남은 묶음만 읽는다. 오래된 것부터 지워 개수를 넘지 않게 한다.
 */
const STORE = "cp.talkNotes";
const MAX = 400;

type Saved = Record<string, { d: TalkDraft; t: number }>;

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? (JSON.parse(raw) as Saved) : {};
  } catch {
    return {};
  }
}

export function getNote(key: string): TalkDraft | null {
  const hit = load()[key];
  // 저장된 모양이 틀렸으면 없는 셈 친다
  return hit ? parseDraft(JSON.stringify(hit.d)) : null;
}

export function putNote(key: string, d: TalkDraft) {
  const all = load();
  all[key] = { d, t: Date.now() };
  const keys = Object.keys(all);
  if (keys.length > MAX) {
    for (const k of keys
      .sort((x, y) => (all[x]?.t ?? 0) - (all[y]?.t ?? 0))
      .slice(0, keys.length - MAX))
      delete all[k];
  }
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    // 저장 공간이 꽉 차면 이어 읽기만 못 할 뿐 분석은 그대로 간다
  }
}
