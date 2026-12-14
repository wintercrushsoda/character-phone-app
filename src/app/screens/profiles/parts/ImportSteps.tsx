import { Icon } from "@app/ui";
import { addedChars, readTalk, type TalkDraft } from "@core/talkImport";
import { type Dispatch, type ReactNode, type SetStateAction, useId, useRef } from "react";
import { COPY } from "../copy";
import type { PickedFile } from "./ImportTalk";

const T = COPY.importTalk;

export interface DraftRow {
  key: string;
  text: string;
  off: boolean;
  /** 캐릭터 묶음에서 말투 예시 줄 */
  kind?: "speech";
}
export interface DraftRows {
  relationship: DraftRow[];
  memory: DraftRow[];
  character: DraftRow[];
}

let seq = 0;
const row = (text: string, kind?: "speech"): DraftRow => ({
  key: `r${seq++}`,
  text,
  off: false,
  ...(kind ? { kind } : {}),
});

export function toRows(d: TalkDraft): DraftRows {
  return {
    relationship: d.relationship.map((t) => row(t)),
    memory: d.memory.map((t) => row(t)),
    character: [...d.personality.map((t) => row(t)), ...d.speech.map((t) => row(t, "speech"))],
  };
}

const sizeLabel = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))}KB`
    : `${(bytes / 1024 / 1024).toFixed(1)}MB`;

/** ① 넣기: .txt 파일 여러 개 + 붙여넣기 */
export function StepPut({
  files,
  setFiles,
  paste,
  setPaste,
  intro = T.intro,
  afterFiles,
}: {
  files: PickedFile[];
  setFiles: Dispatch<SetStateAction<PickedFile[]>>;
  paste: string;
  setPaste: (v: string) => void;
  intro?: string;
  /** 파일 줄 밑 안내 (대화 파일로 시작: 찾은 캐릭터 이름) */
  afterFiles?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pasteId = useId();
  const add = async (list: FileList | null) => {
    const picked = [...(list ?? [])];
    const read = await Promise.all(
      picked.map(async (f) => {
        let talk = null;
        try {
          talk = readTalk(f.name, await f.text());
        } catch {
          talk = null;
        }
        return { id: `${f.name}-${f.size}-${f.lastModified}`, name: f.name, size: f.size, talk };
      }),
    );
    setFiles((now) => [...now, ...read.filter((r) => !now.some((n) => n.id === r.id))]);
  };

  return (
    <>
      <p className="it-lead">{intro}</p>
      <p className="it-label">{T.fileTitle}</p>
      <button type="button" className="it-drop pf-press" onClick={() => input.current?.click()}>
        <b>{T.filePick}</b>
        <span>{T.fileSub}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept=".txt,text/plain"
        multiple
        hidden
        data-testid="import-file"
        onChange={(e) => {
          void add(e.target.files);
          e.target.value = "";
        }}
      />
      {files.length > 0 && (
        <ul className="it-files">
          {files.map((f) => (
            <li key={f.id} className="it-file glass-widget">
              <Icon name="file" size={18} stroke={1.7} />
              <span className="it-file-name">{f.name}</span>
              <span className="it-file-size num">
                {f.talk ? sizeLabel(f.size) : T.fileFailed(f.name)}
              </span>
              <button
                type="button"
                className="it-file-x"
                aria-label={T.removeFile(f.name)}
                onClick={() => setFiles((now) => now.filter((n) => n.id !== f.id))}
              >
                <Icon name="clear" size={18} stroke={1.7} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {afterFiles}
      <label className="it-label" htmlFor={pasteId}>
        {T.pasteTitle}
      </label>
      <div className="pf-box glass-widget">
        <textarea
          id={pasteId}
          className="pf-area it-paste"
          value={paste}
          placeholder={T.pastePlaceholder}
          onChange={(e) => setPaste(e.target.value)}
        />
      </div>
      <p className="it-note">
        {T.toolHint}{" "}
        <a href={T.toolUrl} target="_blank" rel="noreferrer noopener">
          {T.toolLink} ›
        </a>
      </p>
    </>
  );
}

/** 고치기·빼기 줄 목록 */
export function LineList({
  title,
  rows,
  onChange,
}: {
  title: string;
  rows: DraftRow[];
  onChange: (key: string, patch: Partial<DraftRow>) => void;
}) {
  if (rows.length === 0) return <p className="it-note">{T.noLines}</p>;
  return (
    <ul className="it-lines glass-widget">
      {rows.map((r, i) => (
        <li key={r.key} className="it-line" data-off={r.off || undefined}>
          {r.kind === "speech" && <span className="it-tag">{T.speechTag}</span>}
          <textarea
            className="it-line-text"
            aria-label={`${title} ${T.lineLabel(i + 1)}`}
            rows={1}
            value={r.text}
            disabled={r.off}
            onChange={(e) => onChange(r.key, { text: e.target.value })}
          />
          <button
            type="button"
            className="it-pill pf-press"
            onClick={() => onChange(r.key, { off: !r.off })}
          >
            {r.off ? T.restore : T.drop}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** 한 묶음의 줄을 바꾸는 함수 */
export const rowChanger =
  (setRows: Dispatch<SetStateAction<DraftRows | null>>, group: keyof DraftRows) =>
  (key: string, patch: Partial<DraftRow>) =>
    setRows((now) =>
      now
        ? { ...now, [group]: now[group].map((r) => (r.key === key ? { ...r, ...patch } : r)) }
        : now,
    );

/** ③ 결과 초안: 줄마다 고치기·빼기. top은 맨 위에 더하는 묶음(새 캐릭터·나) */
export function StepResult({
  character,
  rows,
  setRows,
  picked,
  top,
}: {
  character: string;
  rows: DraftRows;
  setRows: Dispatch<SetStateAction<DraftRows | null>>;
  picked: TalkDraft;
  /** 있으면 캐릭터 묶음은 그 안에서 그리고 여기서는 뺀다 */
  top?: ReactNode;
}) {
  const groups: { key: keyof DraftRows; title: string; to: string }[] = [
    { key: "relationship", title: T.groupRelationship, to: T.toPair },
    { key: "memory", title: T.groupMemory, to: T.toPair },
    ...(top
      ? []
      : [
          {
            key: "character" as const,
            title: T.groupCharacter(character),
            to: T.toProfile(character),
          },
        ]),
  ];
  const lines = Object.values(picked).flat().length;

  return (
    <>
      <p className="it-lead">{T.resultIntro}</p>
      {top}
      {groups.map((g) => (
        <section key={g.key} className="it-group">
          <div className="it-group-head">
            <h3>{g.title}</h3>
            <span>→ {g.to}</span>
          </div>
          <LineList title={g.title} rows={rows[g.key]} onChange={rowChanger(setRows, g.key)} />
        </section>
      ))}
      <p className="it-costnote">{T.costNote(lines, addedChars(picked))}</p>
    </>
  );
}
