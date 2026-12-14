import { askMemoNote } from "@app/ai";
import { noteError } from "@app/diag";
import { Presence, StatusBar, usePresence } from "@app/shell";
import { useAccountData, useActions, useBackLayer } from "@app/state";
import { Avatar, EmptyState, Icon, useToast } from "@app/ui";
import { errorKindOf } from "@core/ai";
import { firstLine, isBlankMemo, memosOf, memoTitle } from "@core/memos";
import { formatAgo, formatClock, formatShortDate } from "@core/summary";
import type { Memo, MemoId, Phone } from "@core/types";
import { useEffect, useRef, useState } from "react";
import { COPY, NOTE_ERROR } from "./copy";
import "./memo.css";

/** 쓰는 중인 메모. id가 없으면 새 메모 */
interface Draft {
  id?: MemoId;
  title: string;
  body: string;
}

/** 캐릭터의 한마디: 기다리는 중 / 받은 글 */
type Note = { kind: "wait" } | { kind: "done"; text: string } | null;

/**
 * 메모 (X-02, 시안 X2). 목록 → 쓰기·고치기. 빈 메모는 남기지 않는다.
 * 쓰는 화면 아래 "○○에게 보여 주기"(X-03)로 이 폰 첫 친구의 한마디를 듣는다.
 */
export function MemoApp({
  phone,
  now,
  battery,
}: {
  phone: Phone;
  now: number;
  battery: number | null;
}) {
  const data = useAccountData();
  const actions = useActions();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  // 목록으로 돌아가는 동안(340ms) 쓰기 화면을 남겨 둔다 (시안 M3)
  const [view, leaving] = usePresence(draft, 340);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState<Note>(null);
  /** 지우기 확인 창 */
  const [sheet, setSheet] = useState(false);
  // 뒤로 가기: 지우기 창 → 닫기, 쓰는 중 → 저장하고 목록으로
  const closeDraft = useRef<() => void>(() => setDraft(null));
  useBackLayer(draft !== null, () => closeDraft.current());
  useBackLayer(sheet, () => setSheet(false));
  const ask = useRef<AbortController | null>(null);
  useEffect(() => () => ask.current?.abort(), []);

  /**
   * 쓰던 메모를 잃지 않게: 홈으로 나가거나 자동 잠금이 걸려 앱이 닫힐 때,
   * 탭을 닫거나 다른 앱으로 넘어갈 때도 저장한다. (마지막 내용은 ref로 들고 있는다)
   */
  const pending = useRef<() => void>(() => {});
  useEffect(() => {
    const flush = () => pending.current();
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
  /** Esc: 지우기 확인 창 → 닫기, 쓰는 중 → 저장하고 목록으로 (시안 X2) */
  const onEsc = useRef<() => void>(() => {});
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) onEsc.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  if (!data) return null;

  const memos = memosOf(data, phone.id);
  const saved = draft?.id ? data.memos.find((m) => m.id === draft.id) : undefined;
  const changed =
    !!draft &&
    (saved ? saved.title !== draft.title.trim() || saved.body !== draft.body : !isBlankMemo(draft));

  pending.current = () => {
    if (!draft || !changed) return;
    const id = actions.saveMemo(phone.id, draft);
    // 같은 메모를 두 번 새로 만들지 않게 id를 바로 붙여 둔다 (다시 그리기 전에 또 불려도 안전)
    if (!draft.id) {
      draft.id = id;
      setDraft({ ...draft });
    }
  };

  // 보여 줄 친구: 이 폰의 첫 페어 (잠금화면 기념일과 같은 사람)
  const pairId = phone.pairIds[0];
  const pair = data.pairs.find((p) => p.id === pairId);
  const friendOf = data.characters.find((c) => c.id === pair?.characterId);
  const friend = friendOf?.name ?? "";

  const stopAsking = () => {
    ask.current?.abort();
    ask.current = null;
    setAsking(false);
    setNote(null);
  };
  const open = (m?: Memo) => {
    stopAsking();
    setDraft(m ? { id: m.id, title: m.title, body: m.body } : { title: "", body: "" });
  };
  /** 목록으로 돌아가며 저장 (빈 메모면 지워진다) */
  const close = (say = false) => {
    if (draft && changed) {
      actions.saveMemo(phone.id, draft);
      if (say) toast(COPY.saved);
    }
    stopAsking();
    setDraft(null);
  };

  closeDraft.current = () => close();
  onEsc.current = () => {
    if (sheet) setSheet(false);
    else if (draft) close();
  };

  const show = async () => {
    if (!draft || isBlankMemo(draft)) return toast(COPY.writeFirst);
    if (!pairId) return toast(COPY.noFriend);
    ask.current?.abort();
    const ctrl = new AbortController();
    ask.current = ctrl;
    setAsking(true);
    setNote({ kind: "wait" });
    try {
      const text = await askMemoNote(data, pairId, draft, ctrl.signal);
      if (!ctrl.signal.aborted) setNote({ kind: "done", text });
    } catch (e) {
      if (ctrl.signal.aborted) return;
      setNote(null);
      noteError("메모", e);
      toast(NOTE_ERROR[errorKindOf(e)]);
    } finally {
      if (ask.current === ctrl) {
        ask.current = null;
        setAsking(false);
      }
    }
  };

  return (
    <div className="memo" data-edit={draft !== null}>
      <StatusBar now={now} battery={battery} />

      <div className="memo-list mo-under" inert={draft !== null} data-covered={!!view && !leaving}>
        <div className="memo-head">
          <span className="memo-titles">
            <h1 className="memo-h1">{COPY.title}</h1>
            <span className="memo-count num">{COPY.count(memos.length)}</span>
          </span>
          <button
            type="button"
            className="memo-new tap"
            aria-label={COPY.newMemo}
            onClick={() => open()}
          >
            <Icon name="plus" size={20} stroke={2.2} />
          </button>
        </div>
        {memos.length === 0 ? (
          <EmptyState
            icon="memo"
            text={COPY.empty}
            action={COPY.emptyAction}
            onAction={() => open()}
          />
        ) : (
          <div className="memo-card glass-widget">
            {memos.map((m) => {
              const title = memoTitle(m) || COPY.untitled;
              const when = whenLabel(m.updatedAt, now);
              const first = m.title.trim() ? firstLine(m.body) : secondLine(m.body);
              return (
                <button
                  key={m.id}
                  type="button"
                  className="memo-row"
                  aria-label={`${title}, ${when}`}
                  onClick={() => open(m)}
                >
                  <span className="memo-row-title">{title}</span>
                  <span className="memo-row-sub">
                    <span className="num">{when}</span>
                    <span className="memo-row-first">{first || COPY.noBody}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {view && (
        <div className="memo-edit mo-push" data-leaving={leaving || undefined} inert={leaving}>
          <div className="memo-bar">
            <button
              type="button"
              className="memo-round glass-button tap"
              aria-label={COPY.toList}
              onClick={() => close()}
            >
              <Icon name="chevronLeft" size={22} stroke={1.9} />
            </button>
            <span className="memo-bar-right">
              <button
                type="button"
                className="memo-round memo-trash glass-button tap"
                aria-label={COPY.remove}
                onClick={() => (view.id && saved ? setSheet(true) : close())}
              >
                <Icon name="trash" size={20} />
              </button>
              <button
                type="button"
                className="memo-done tap"
                data-on={changed || undefined}
                onClick={() => close(true)}
              >
                {COPY.done}
              </button>
            </span>
          </div>
          <p className="memo-when num">
            {saved
              ? `${formatShortDate(saved.updatedAt)} ${formatClock(saved.updatedAt)}`
              : `${formatShortDate(now)} ${formatClock(now)} · ${COPY.newHint}`}
          </p>
          <div className="memo-fields">
            <input
              className="memo-title-in"
              aria-label={COPY.titleField}
              placeholder={COPY.titlePlaceholder}
              value={view.title}
              onChange={(e) => setDraft({ ...view, title: e.target.value })}
            />
            <textarea
              className="memo-body-in"
              aria-label={COPY.bodyField}
              placeholder={COPY.bodyPlaceholder}
              value={view.body}
              // biome-ignore lint/a11y/noAutofocus: 새 메모는 바로 쓰도록
              autoFocus={!view.id}
              onChange={(e) => setDraft({ ...view, body: e.target.value })}
            />
          </div>

          {friend && (
            <div className="memo-show">
              {note && (
                <div className="memo-note glass-widget" role="status">
                  <Avatar name={friend} photo={friendOf?.photoId} size={36} radius={12} />
                  <span className="memo-note-main">
                    <span className="memo-note-title">{COPY.noteTitle(friend)}</span>
                    {note.kind === "wait" ? (
                      <span className="memo-dots" role="img" aria-label={COPY.reading(friend)}>
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : (
                      <span className="memo-note-text">{note.text}</span>
                    )}
                  </span>
                </div>
              )}
              <button type="button" className="memo-show-btn tap" disabled={asking} onClick={show}>
                <svg
                  aria-hidden="true"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8.5L6 20.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
                </svg>
                {note?.kind === "done" ? COPY.showAgain : COPY.show(friend)}
              </button>
            </div>
          )}
        </div>
      )}

      <Presence value={sheet && draft?.id}>
        {(id) => (
          <>
            <div
              className="memo-veil mo-scrim"
              aria-hidden="true"
              onClick={() => setSheet(false)}
            />
            <div
              className="memo-sheet mo-sheet glass-dark"
              role="dialog"
              aria-modal="true"
              aria-label={COPY.removeTitle}
            >
              <p className="memo-sheet-title">{COPY.removeTitle}</p>
              <p className="memo-sheet-body">{COPY.removeBody}</p>
              <div className="memo-sheet-acts">
                <button
                  type="button"
                  className="memo-sheet-btn tap"
                  data-tone="danger"
                  onClick={() => {
                    actions.deleteMemo(phone.id, id);
                    setSheet(false);
                    stopAsking();
                    setDraft(null);
                    toast(COPY.removed);
                  }}
                >
                  {COPY.removeYes}
                </button>
                <button
                  type="button"
                  className="memo-sheet-btn tap"
                  onClick={() => setSheet(false)}
                >
                  {COPY.cancel}
                </button>
              </div>
            </div>
          </>
        )}
      </Presence>
    </div>
  );
}

/** 목록 시각: 오늘은 "21:02", 어제는 "어제", 그 전은 "12월 2일" */
function whenLabel(t: number, now: number): string {
  const ago = formatAgo(t, now);
  if (ago === "어제") return ago;
  if (new Date(t).toDateString() === new Date(now).toDateString()) return formatClock(t);
  return formatShortDate(t);
}

/** 제목이 본문 첫 줄에서 왔으면 목록 둘째 줄은 본문 다음 줄 */
function secondLine(body: string): string {
  const lines = body
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return lines[1] ?? "";
}
