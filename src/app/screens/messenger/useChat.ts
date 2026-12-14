import { noteError } from "@app/diag";
import { useAccountData, useActions, useReadAccount, useReplySource } from "@app/state";
import { readySound, useToast } from "@app/ui";
import { AiError, type AiErrorKind, errorKindOf } from "@core/ai";
import { chatRows, lastReplyIds, messagesOf, splitReply } from "@core/chat";
import type { Message, MessageId, PairId, RoomId } from "@core/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COPY } from "./copy";
import { CHAT_TIMING as T } from "./timing";

/**
 * idle 쉬는 중 · sent 보냈고 아직 안 읽음("1") · typing 입력 중(첫 글자 전, 점 세 개)
 * · streaming 글자가 오는 중 (A-04)
 */
export type ChatPhase = "idle" | "sent" | "typing" | "streaming";

interface Job {
  stop: AbortController;
  /** 대화방을 나간 뒤에도 받고 있는 답장. 다 받으면 안 읽음으로 저장하고 새 메시지 배너를 띄운다 */
  away: boolean;
  timers: ReturnType<typeof setTimeout>[];
  /** 지금까지 화면에 보여 준 글 (멈추면 여기까지 남긴다) */
  shown: string;
  /** 오는 중인 말풍선이 처음 보인 시각 */
  startedAt: number;
}

/** 대화방을 나간 뒤 받은 답장 하나 (새 메시지 배너 P-08) */
export interface Arrival {
  pairId: PairId;
  roomId: RoomId;
  text: string;
}

export const arrivalListeners = new Set<(a: Arrival) => void>();
/** 다른 화면에 있을 때 답장이 오면 알려 준다. 돌려준 함수로 그만 듣는다 */
export function onArrival(listen: (a: Arrival) => void): () => void {
  arrivalListeners.add(listen);
  return () => arrivalListeners.delete(listen);
}

/** 지금 화면에 열려 있는 대화방. 나갔다 다시 들어왔으면 배너 없이 읽음으로 받는다 */
export const viewing = new Map<RoomId, number>();

/** 대화방을 나간 뒤에도 받고 있는 답장 (방마다 하나). 다시 들어오면 "입력 중"으로 이어 보여 준다 */
export const background = new Map<RoomId, Promise<void>>();

/**
 * 대화방 하나의 동작: 보내기 → 읽음 → 입력 중 → 글자가 오는 대로 말풍선이 생기고 길어짐 (A-04, C-04~C-06),
 * 멈추기(C-10, 받은 데까지는 남김), 마지막 답장 다시 받기(C-09), 하나 지우기(C-08),
 * 답장을 못 받으면 오류 안내 카드 (A-06, 저장하지 않음).
 * 답장은 useReplySource()가 주는 곳(AI)에서 받는다.
 */
export function useChat(pairId: PairId, roomId: RoomId) {
  const data = useAccountData();
  const actions = useActions();
  const replies = useReplySource();
  const toast = useToast();
  const [phase, setPhase] = useState<ChatPhase>("idle");
  /** 오는 중인 답장 (저장 전) */
  const [live, setLive] = useState<{ text: string; at: number } | null>(null);
  const [error, setError] = useState<AiErrorKind | null>(null);
  /** 아직 캐릭터가 안 읽은 내 메시지 ("1" 표시) */
  const [unseen, setUnseen] = useState<ReadonlySet<MessageId>>(new Set());
  const job = useRef<Job | null>(null);
  /** 오는 중에 이미 보여 준 뒤 저장한 말풍선. 다시 떠오르는 움직임을 주지 않는다 */
  const quiet = useRef(new Set<MessageId>());
  const read = useReadAccount();
  /** 이 시각 뒤에 생긴 말풍선만 떠오르는 움직임을 준다 */
  const [openedAt] = useState(() => Date.now());

  const messages = useMemo<Message[]>(() => (data ? messagesOf(data, roomId) : []), [data, roomId]);
  const lastReply = useMemo(() => new Set(lastReplyIds(messages)), [messages]);
  const rows = useMemo(() => {
    if (!live) return chatRows(messages);
    // 오는 중인 말풍선도 같은 모양으로 그린다. 아직 시각은 붙이지 않는다
    const parts = splitReply(live.text).map(
      (text, i): Message => ({
        id: `live-${i}` as MessageId,
        roomId,
        sender: "character",
        text,
        photoIds: [],
        sentAt: live.at,
        unread: false,
        deleted: false,
      }),
    );
    return chatRows([...messages, ...parts]).map((r) =>
      r.kind === "message" && r.key.startsWith("live-") ? { ...r, time: "" } : r,
    );
  }, [messages, live, roomId]);

  // 대화방을 보고 있는 동안 들어온 메시지는 바로 읽음
  useEffect(() => {
    if (messages.some((m) => m.unread)) actions.readRoom(roomId);
  }, [messages, roomId, actions]);

  const cancel = useCallback(() => {
    const j = job.current;
    if (!j) return null;
    j.stop.abort();
    for (const t of j.timers) clearTimeout(t);
    job.current = null;
    return j;
  }, []);

  // 대화방을 나가도 받던 답장은 끝까지 받는다 (P-08). 멈추기는 멈추기 단추로만
  useEffect(
    () => () => {
      const j = job.current;
      if (j) j.away = true;
      job.current = null;
    },
    [],
  );

  // 이 방을 보고 있는 동안 표시해 둔다
  useEffect(() => {
    viewing.set(roomId, (viewing.get(roomId) ?? 0) + 1);
    return () => {
      const n = (viewing.get(roomId) ?? 1) - 1;
      if (n > 0) viewing.set(roomId, n);
      else viewing.delete(roomId);
    };
  }, [roomId]);

  // 나갔다 다시 들어왔는데 아직 답장을 받는 중이면 "입력 중"으로 이어 보여 준다
  useEffect(() => {
    const running = background.get(roomId);
    if (!running) return;
    let here = true;
    setPhase("typing");
    void running.finally(() => here && setPhase("idle"));
    return () => {
      here = false;
    };
  }, [roomId]);

  /** 답장 말풍선 하나를 저장한다. 나간 뒤면 안 읽음으로 두고 배너에 알린다 */
  const add = useCallback(
    (j: Job | null, part: string) => {
      // 나갔다가 다시 들어와 보고 있으면 "나가 있음"이 아니다
      const away = j?.away === true && !viewing.get(roomId);
      const m = actions.addReply(roomId, part, away);
      if (away) for (const listen of arrivalListeners) listen({ pairId, roomId, text: part });
      return m;
    },
    [actions, pairId, roomId],
  );

  /** 받은 글을 말풍선으로 저장한다 */
  const keep = useCallback(
    (j: Job | null, text: string, animate: boolean) => {
      for (const part of splitReply(text)) {
        const m = add(j, part);
        if (!animate) quiet.current.add(m.id);
      }
    },
    [add],
  );

  const reply = useCallback(
    async (skipRead: boolean) => {
      cancel();
      setError(null);
      const j: Job = {
        stop: new AbortController(),
        away: false,
        timers: [],
        shown: "",
        startedAt: 0,
      };
      job.current = j;
      const stopped = () => j.stop.signal.aborted;
      const wait = (ms: number) =>
        new Promise<void>((done) => {
          j.timers.push(setTimeout(done, ms));
        });
      try {
        if (!skipRead) {
          setPhase("sent");
          await wait(T.readAfter);
          if (stopped()) return;
        }
        setUnseen(new Set());
        setPhase("typing");
        const snapshot = read();
        if (!snapshot) return;
        // 입력 중 표시를 최소한 typingMin 동안은 보여 준 뒤에 글을 꺼낸다
        const showFrom = Date.now() + T.typingMin;
        let latest = "";
        let pending: ReturnType<typeof setTimeout> | null = null;
        /** 다 받은 뒤에는 늦게 울린 보여 주기를 무시한다 */
        let done = false;
        const show = () => {
          if (done || stopped() || !latest.trim()) return;
          if (!j.startedAt) j.startedAt = Date.now();
          j.shown = latest;
          setLive({ text: latest, at: j.startedAt });
          setPhase("streaming");
        };
        const onText = (soFar: string) => {
          latest = soFar;
          const rest = showFrom - Date.now();
          if (rest <= 0) show();
          else if (!pending) {
            pending = setTimeout(show, rest);
            j.timers.push(pending);
          }
        };
        const text = await replies.reply({
          data: snapshot,
          pairId,
          roomId,
          now: Date.now(),
          signal: j.stop.signal,
          onText,
        });
        done = true;
        if (pending) clearTimeout(pending);
        if (stopped()) return;
        if (splitReply(text).length === 0) throw new AiError("refused");
        if (j.shown) {
          // 글자가 오는 대로 보여 줬으면 그대로 굳힌다
          keep(j, text, false);
        } else {
          // 한 번에 받았으면 입력 중을 보여 준 뒤 말풍선을 하나씩 내보낸다 (C-04)
          const rest = showFrom - Date.now();
          if (rest > 0) await wait(rest);
          for (const [i, part] of splitReply(text).entries()) {
            if (i > 0) await wait(T.partGap);
            if (stopped()) return;
            add(j, part);
          }
        }
      } catch (e) {
        // 멈추기·나가기로 끊긴 것은 오류가 아니다. 그 밖에는 받던 글을 버리고 안내 카드를 띄운다
        if (!stopped()) {
          noteError("답장", e);
          setError(errorKindOf(e));
        }
      } finally {
        if (job.current === j) {
          job.current = null;
          setLive(null);
          setPhase("idle");
        }
      }
    },
    [add, cancel, keep, pairId, read, replies, roomId],
  );

  /** 답장 받기를 시작하고, 나가도 이어지게 방마다 적어 둔다 */
  const start = (skipRead: boolean) => {
    const p = reply(skipRead).finally(() => {
      if (background.get(roomId) === p) background.delete(roomId);
    });
    background.set(roomId, p);
  };

  const busy = phase !== "idle";

  return {
    rows,
    phase,
    busy,
    error,
    unseen,
    /** 방금 생긴 말풍선이면 떠오르며 나타난다 */
    isFresh: (m: Message) => m.sentAt > openedAt && !quiet.current.has(m.id),
    isLastReply: (id: MessageId) => lastReply.has(id),
    /** 글 또는 사진 보내기 (C-07: 사진은 photoIds에 "폰ID:사진ID"로) */
    send(text: string, photoIds: readonly string[] = []) {
      const t = text.trim();
      if ((!t && photoIds.length === 0) || busy) return false;
      setError(null);
      const m = actions.sendMessage(roomId, t, photoIds);
      setUnseen((s) => new Set(s).add(m.id));
      // 나가 있는 동안 답장이 오면 알림음을 낼 수 있게, 누른 지금 소리를 준비한다
      readySound();
      start(false);
      return true;
    },
    stop() {
      const j = cancel();
      if (!j) return;
      const got = j.shown;
      if (got.trim()) keep(null, got, false);
      setLive(null);
      setUnseen(new Set());
      setPhase("idle");
      toast(got.trim() ? COPY.stoppedKept : COPY.stopped);
    },
    /** 오류 안내의 "다시 보내기": 보낸 말은 그대로 두고 답장만 다시 받는다 */
    retry() {
      if (busy) return;
      start(true);
    },
    regenerate() {
      if (busy || lastReply.size === 0) return;
      actions.deleteMessages(roomId, [...lastReply]);
      start(true);
    },
    remove(id: MessageId) {
      actions.deleteMessages(roomId, [id]);
      toast(COPY.deleted);
    },
  };
}

export type Chat = ReturnType<typeof useChat>;
