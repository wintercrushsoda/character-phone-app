import { addPhotos, pickImages, usePhotos, usePhotoUrl } from "@app/photos";
import { useAccountData, useActions } from "@app/state";
import { Icon } from "@app/ui";
import { actsOn, plainActs } from "@core/acts";
import { countByDay, monthOf } from "@core/calendar";
import { listRooms, messagesOf, ROOM_TITLE_MAX, roomsOf } from "@core/chat";
import { newestFirst, photoRef } from "@core/photos";
import { startOfDay } from "@core/summary";
import type { PairId, RoomId, Timestamp } from "@core/types";
import { useState } from "react";
import { COPY, roomTitle } from "../copy";
import { ROOM_MENU, type RoomDo } from "../menus";
import { useOverlay } from "./useEscape";

/** 서랍 안 화면: 목록 · 이름 바꾸기(F5) · 비우기·지우기 확인(F6) · 날짜로 가기(F7) */
export type SheetView =
  | { kind: "list" }
  | { kind: "rename" | "clear" | "delete"; roomId: RoomId }
  | { kind: "cal"; at: Timestamp }
  | { kind: "photo" };

/**
 * 머리의 대화방 이름을 누르면 올라오는 서랍 (C-02, C-11, C-12).
 * 대화방 고르기 · ··· 메뉴 · 새 대화방. 이름 바꾸기와 확인 창은 서랍 안 내용이 바뀌는 방식이다.
 */
export function RoomSheet({
  phoneId,
  pairId,
  name,
  current,
  now,
  start = { kind: "list" },
  onPick,
  onJump,
  onExport,
  onToast,
  onClose,
  onSendPhoto,
}: {
  /** 사진 보내기에서 보여 줄 사진첩의 폰 */
  phoneId: string;
  pairId: PairId;
  name: string;
  current: RoomId;
  now: number;
  /** 처음 보여 줄 서랍 안 화면. 날짜 구분선을 누르면 달력으로 연다 */
  start?: SheetView;
  onPick: (roomId: RoomId) => void;
  /** 달력에서 고른 날(0시)로 대화를 옮긴다 */
  onJump: (day: Timestamp) => void;
  onExport: (roomId: RoomId) => void;
  onToast: (text: string) => void;
  onClose: () => void;
  /** 사진 보내기 (C-07): 고른 사진 번호("폰ID:사진ID") */
  onSendPhoto: (ref: string) => void;
}) {
  const data = useAccountData();
  const actions = useActions();
  const [view, setView] = useState<SheetView>(start);
  // Esc: 이름 바꾸기·확인 창이면 목록으로, 목록·달력이면 서랍을 닫는다
  const ref = useOverlay<HTMLDivElement>(() =>
    view.kind === "list" || view.kind === "cal" || view.kind === "photo"
      ? onClose()
      : setView({ kind: "list" }),
  );
  const [open, setOpen] = useState<RoomId | null>(null);
  if (!data) return null;
  const rows = listRooms(data, pairId, now);
  const acts = actsOn(data.pairs.find((p) => p.id === pairId));
  const only = rows.length <= 1;
  const toList = () => {
    setView({ kind: "list" });
    setOpen(null);
  };

  const pick = (what: RoomDo, roomId: RoomId) => {
    if (what === "export") return onExport(roomId);
    if (what === "delete" && only) return onToast(COPY.onlyRoom);
    setView({ kind: what, roomId });
  };

  const target =
    view.kind === "list" || view.kind === "cal" || view.kind === "photo"
      ? undefined
      : data.rooms.find((r) => r.id === view.roomId);
  const label =
    view.kind === "photo"
      ? COPY.sendPhoto
      : view.kind === "cal"
        ? COPY.jumpTitle
        : view.kind === "rename"
          ? COPY.renameLabel
          : view.kind === "clear"
            ? COPY.clearLabel
            : view.kind === "delete"
              ? COPY.deleteLabel
              : COPY.roomsTitle(name);

  return (
    <>
      <div className="ms-sheet-veil mo-scrim" aria-hidden="true" onClick={onClose} />
      <div
        ref={ref}
        className="ms-sheet mo-sheet glass-dark"
        role="dialog"
        aria-modal="true"
        aria-label={label}
      >
        <span className="ms-sheet-handle" aria-hidden="true" />
        {view.kind === "list" && (
          <>
            <div className="ms-sheet-head">
              <span className="ms-sheet-title">{COPY.roomsTitle(name)}</span>
              <span className="ms-sheet-count num">{COPY.roomsCount(rows.length)}</span>
            </div>
            <div className="ms-sheet-list">
              {rows.map(({ room, last, when }) => {
                const isCur = room.id === current;
                const isOpen = open === room.id;
                const title = roomTitle(room.title);
                return (
                  <div key={room.id} className="ms-room" data-on={isCur || isOpen}>
                    <div className="ms-room-line">
                      <button
                        type="button"
                        className="ms-room-main"
                        aria-current={isCur}
                        aria-label={COPY.roomOpen(title, isCur)}
                        onClick={() => onPick(room.id)}
                      >
                        <span className="ms-room-title">
                          {title}
                          {isCur && (
                            <Icon name="check" size={16} stroke={2.2} color="var(--p-soft)" />
                          )}
                        </span>
                        <span className="ms-room-sub">
                          <span className="ms-room-last">
                            {last
                              ? last.photoIds.length
                                ? COPY.photo
                                : plainActs(last.text, acts)
                              : COPY.noMessages}
                          </span>
                          <span className="num">{when}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="ms-room-more tap"
                        aria-label={COPY.roomMore(title)}
                        aria-expanded={isOpen}
                        onClick={() => setOpen(isOpen ? null : room.id)}
                      >
                        <Icon name="more" size={18} stroke={2.4} />
                      </button>
                    </div>
                    {isOpen && (
                      <div className="ms-room-acts">
                        {ROOM_MENU.map((it) => {
                          const off = it.off?.({ only }) ?? false;
                          return (
                            <button
                              key={it.id}
                              type="button"
                              className="ms-room-act glass-button tap"
                              data-danger={it.danger || undefined}
                              data-off={off || undefined}
                              aria-disabled={off}
                              onClick={() => pick(it.id, room.id)}
                            >
                              <Icon name={it.icon} size={20} />
                              {it.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              className="ms-sheet-new tap"
              onClick={() => onPick(actions.createRoom(pairId, COPY.newRoom))}
            >
              <Icon name="plus" size={20} stroke={2} />
              {COPY.newRoom}
            </button>
          </>
        )}

        {view.kind === "cal" && (
          <DateJumpView
            at={view.at}
            now={now}
            room={roomTitle(data.rooms.find((r) => r.id === current)?.title ?? "")}
            times={messagesOf(data, current).map((m) => m.sentAt)}
            onPick={onJump}
            onClose={onClose}
          />
        )}

        {view.kind === "photo" && (
          <PhotoPickView
            phoneId={phoneId}
            name={name}
            onSend={onSendPhoto}
            onToast={onToast}
            onClose={onClose}
          />
        )}

        {view.kind === "rename" && target && (
          <RenameView
            initial={roomTitle(target.title)}
            onCancel={toList}
            onSave={(title) => {
              actions.renameRoom(target.id, title);
              onToast(COPY.renameDone);
              toList();
            }}
          />
        )}

        {(view.kind === "clear" || view.kind === "delete") && target && (
          <AskView
            kind={view.kind}
            title={roomTitle(target.title)}
            count={messagesOf(data, target.id).length}
            name={name}
            hasGreeting={!!data.pairs.find((p) => p.id === pairId)?.greeting.trim()}
            onExport={() => {
              onExport(target.id);
              toList();
            }}
            onCancel={toList}
            onConfirm={() => {
              if (view.kind === "clear") {
                actions.clearRoom(target.id);
                onToast(COPY.cleared);
                toList();
                return;
              }
              if (!actions.deleteRoom(target.id)) return onToast(COPY.onlyRoom);
              onToast(COPY.roomDeleted);
              // 지금 보던 대화방을 지우면 목록 맨 위 대화방으로 간다
              if (target.id === current) {
                const after = roomsOf(data, pairId).filter((r) => r.id !== target.id)[0];
                if (after) return onPick(after.id);
              }
              toList();
            }}
          />
        )}
      </div>
    </>
  );
}

/** 이름 바꾸기 (시안 F5): 입력 칸 · 글자 수 · 저장/취소 */
function RenameView({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (title: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const next = draft.trim();
  // 바뀐 게 없으면 저장을 끈다. 비우면 기본 대화방이 된다
  const canSave = (next || COPY.defaultRoom) !== initial;
  const save = () => canSave && onSave(next === COPY.defaultRoom ? "" : next);

  return (
    <div className="ms-sheet-view">
      <div className="ms-view-head">
        <button
          type="button"
          className="ms-room-more tap"
          aria-label={COPY.toRooms}
          onClick={onCancel}
        >
          <Icon name="chevronLeft" size={18} stroke={1.9} />
        </button>
        <span className="ms-sheet-title">{COPY.rename}</span>
        <span className="ms-view-spacer" aria-hidden="true" />
      </div>
      <label className="ms-rename-field">
        <span className="ms-rename-inner">
          <span className="ms-rename-label">{COPY.renameField}</span>
          <input
            className="ms-rename-input"
            maxLength={ROOM_TITLE_MAX}
            placeholder={COPY.defaultRoom}
            value={draft}
            // biome-ignore lint/a11y/noAutofocus: 이름 바꾸기를 누른 뒤 바로 쓰도록 (시안 F5)
            autoFocus
            onChange={(e) => setDraft(e.target.value.slice(0, ROOM_TITLE_MAX))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                save();
              }
            }}
          />
        </span>
        {draft && (
          <button
            type="button"
            className="ms-rename-clear tap"
            aria-label={COPY.renameClear}
            onClick={() => setDraft("")}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" fill="rgba(255,255,255,0.35)" />
              <path
                d="M9 9l6 6M15 9l-6 6"
                stroke="#2A2A30"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </label>
      <div className="ms-rename-hint">
        <span>{next ? "" : COPY.renameEmpty}</span>
        <span className="num">{COPY.renameCount(draft.length, ROOM_TITLE_MAX)}</span>
      </div>
      <div className="ms-view-actions">
        <button
          type="button"
          className="ms-view-btn tap"
          data-tone={canSave ? "main" : undefined}
          disabled={!canSave}
          onClick={save}
        >
          {COPY.save}
        </button>
        <button type="button" className="ms-view-btn tap" onClick={onCancel}>
          {COPY.cancel}
        </button>
      </div>
    </div>
  );
}

/** 비우기·지우기 확인 (시안 F6). 권하는 쪽(내보내기)이 흰 단추, 되돌릴 수 없는 쪽은 붉은 유리 */
function AskView({
  kind,
  title,
  count,
  name,
  hasGreeting,
  onExport,
  onConfirm,
  onCancel,
}: {
  kind: "clear" | "delete";
  title: string;
  count: number;
  name: string;
  hasGreeting: boolean;
  onExport: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const clear = kind === "clear";
  return (
    <div className="ms-sheet-view ms-ask">
      <span className="ms-ask-icon" aria-hidden="true">
        <Icon name={clear ? "clear" : "trash"} size={26} />
      </span>
      <p className="ms-ask-title">{clear ? COPY.clearTitle(title) : COPY.deleteTitle(title)}</p>
      <p className="ms-ask-body">
        {clear
          ? hasGreeting
            ? COPY.clearBody(count, name)
            : COPY.clearBodyNoGreeting(count)
          : COPY.deleteBody(count)}
      </p>
      <div className="ms-view-actions">
        <button type="button" className="ms-view-btn tap" data-tone="main" onClick={onExport}>
          {COPY.exportFirst}
        </button>
        <button type="button" className="ms-view-btn tap" data-tone="danger" onClick={onConfirm}>
          {clear ? COPY.clear : COPY.delete}
        </button>
        <button type="button" className="ms-view-btn tap" onClick={onCancel}>
          {COPY.cancel}
        </button>
      </div>
    </div>
  );
}

/** 날짜로 가기 (시안 F7, C-13). 점이 있는 날 = 이 대화방에서 얘기한 날. 누르면 그날 대화로 */
function DateJumpView({
  at,
  now,
  room,
  times,
  onPick,
  onClose,
}: {
  at: Timestamp;
  now: number;
  room: string;
  times: Timestamp[];
  onPick: (day: Timestamp) => void;
  onClose: () => void;
}) {
  const month = monthOf(at);
  const counts = countByDay(times);
  const today = startOfDay(now);
  const picked = startOfDay(at);

  return (
    <div className="ms-sheet-view">
      <div className="ms-view-head">
        <span className="ms-view-spacer" aria-hidden="true" />
        <span className="ms-view-titles">
          <span className="ms-sheet-title">{COPY.jumpTitle}</span>
          <span className="ms-view-sub">{COPY.jumpSub(room, month.month)}</span>
        </span>
        <button
          type="button"
          className="ms-room-more tap"
          aria-label={COPY.close}
          onClick={onClose}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="ms-cal-week" aria-hidden="true">
        {COPY.weekdays.map((w, i) => (
          <span key={w} className="ms-cal-wd" data-sun={i === 6 || undefined}>
            {w}
          </span>
        ))}
      </div>
      <div className="ms-cal-grid">
        {month.days.map((c) => {
          const n = counts.get(c.at) ?? 0;
          return (
            <button
              key={c.at}
              type="button"
              className="ms-cal-day"
              style={c.day === 1 ? { gridColumnStart: c.col + 1 } : undefined}
              disabled={n === 0}
              data-has={n > 0 || undefined}
              data-sel={c.at === picked || undefined}
              data-today={c.at === today || undefined}
              data-future={c.at > today || undefined}
              aria-label={COPY.jumpDay(month.month, c.day, c.at === today, n)}
              onClick={() => onPick(c.at)}
            >
              <span className="num">{c.day}</span>
              <span className="ms-cal-dot" aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <p className="ms-cal-hint">{COPY.jumpHint}</p>
    </div>
  );
}

/** 사진 보내기에 보여 주는 최근 사진 수 (시안: 4칸 × 2줄) */
const RECENT_PHOTOS = 8;

/**
 * 사진 보내기 (C-07, 시안 사진 보내기): 이 폰 사진첩의 최근 사진 8장에서 하나 고르기.
 * "다른 앨범에서"는 기기의 사진 고르기 창을 열고, 고른 사진을 사진첩에 넣은 뒤 골라 둔다.
 */
function PhotoPickView({
  phoneId,
  name,
  onSend,
  onToast,
  onClose,
}: {
  phoneId: string;
  name: string;
  onSend: (ref: string) => void;
  onToast: (text: string) => void;
  onClose: () => void;
}) {
  const photos = newestFirst(usePhotos(phoneId) ?? []).slice(0, RECENT_PHOTOS);
  const [picked, setPicked] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const other = async () => {
    if (adding) return;
    const files = await pickImages(false);
    if (!files.length) return;
    setAdding(true);
    try {
      const [added] = await addPhotos(phoneId, files);
      if (added) setPicked(added.id);
      else onToast(COPY.photoFailed);
    } finally {
      setAdding(false);
    }
  };
  const on = !!picked && photos.some((p) => p.id === picked);

  return (
    <div className="ms-sheet-view">
      <div className="ms-view-head">
        <span className="ms-view-spacer" aria-hidden="true" />
        <span className="ms-view-titles">
          <span className="ms-sheet-title">{COPY.sendPhoto}</span>
          <span className="ms-view-sub">{COPY.photoSub}</span>
        </span>
        <button
          type="button"
          className="ms-room-more tap"
          aria-label={COPY.close}
          onClick={onClose}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {photos.length === 0 ? (
        <p className="ms-pics-empty">{COPY.photoEmpty}</p>
      ) : (
        <div className="ms-pics" role="listbox" aria-label={COPY.photoPick}>
          {photos.map((p, i) => (
            <PickTile
              key={p.id}
              phoneId={phoneId}
              id={p.id}
              label={COPY.photoItem(i + 1, picked === p.id)}
              on={picked === p.id}
              onPick={() => setPicked(picked === p.id ? null : p.id)}
            />
          ))}
        </div>
      )}
      <div className="ms-view-actions ms-view-actions--row">
        <button
          type="button"
          className="ms-view-btn tap"
          aria-busy={adding}
          onClick={() => void other()}
        >
          {COPY.otherAlbum}
        </button>
        <button
          type="button"
          className="ms-view-btn tap"
          data-tone={on ? "main" : undefined}
          disabled={!on}
          onClick={() => picked && onSend(photoRef(phoneId, picked))}
        >
          {COPY.photoSend}
        </button>
      </div>
      <p className="ms-cal-hint">{COPY.photoHint(name)}</p>
    </div>
  );
}

function PickTile({
  phoneId,
  id,
  label,
  on,
  onPick,
}: {
  phoneId: string;
  id: string;
  label: string;
  on: boolean;
  onPick: () => void;
}) {
  const url = usePhotoUrl(phoneId, id, "thumb");
  return (
    <button
      type="button"
      role="option"
      className="ms-pic"
      aria-selected={on}
      aria-label={label}
      onClick={onPick}
    >
      {url && <img src={url} alt="" draggable={false} />}
      <span className="ms-pic-check" aria-hidden="true">
        {on && <Icon name="check" size={12} stroke={3} />}
      </span>
    </button>
  );
}
