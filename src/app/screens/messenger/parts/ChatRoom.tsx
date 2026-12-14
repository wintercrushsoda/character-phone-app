import { useAiSettings } from "@app/ai";
import { Presence, StatusBar } from "@app/shell";
import { useAccountData, useSpend } from "@app/state";
import { Avatar, downloadText, Icon, useToast } from "@app/ui";
import { actsOn, plainActs } from "@core/acts";
import { PROVIDERS } from "@core/ai";
import { exportText, messagesOf } from "@core/chat";
import { startOfDay } from "@core/summary";
import type { MessageId, PairId, RoomId, Timestamp } from "@core/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PushChatCard } from "../../push";
import { AiSettings } from "../../settings";
import { COPY, roomTitle } from "../copy";
import type { MessageDo } from "../menus";
import { useChat } from "../useChat";
import { Composer } from "./Composer";
import { ErrorCard } from "./ErrorCard";
import { MessageMenu } from "./MessageMenu";
import { DayDivider, MessageRow, TypingRow } from "./MessageRow";
import { RoomSheet, type SheetView } from "./RoomSheet";

/** 대화방 화면 (C-02 ~ C-12): 머리 · 말풍선 · 입력 줄, 대화방 서랍과 길게 누르기 메뉴 */
export function ChatRoom({
  phoneId,
  pairId,
  roomId,
  name,
  look,
  backdrop,
  now,
  battery,
  onBack,
  onSwitch,
  jumpDay,
}: {
  /** 이 대화방을 연 폰 (사진 보내기는 이 폰 사진첩에서 고른다) */
  phoneId: string;
  pairId: PairId;
  roomId: RoomId;
  name: string;
  /** 채팅방 테마 바탕 (M2). 없으면 기본(폰 색) */
  look?: "light" | "dark";
  /** 채팅방 배경 사진 (M4). 있으면 말풍선 아래에 깐다 */
  backdrop?: ReactNode;
  now: number;
  battery: number | null;
  onBack: () => void;
  onSwitch: (roomId: RoomId) => void;
  /** 열자마자 이날 대화로 간다 (달력 앱에서 왔을 때) */
  jumpDay?: Timestamp;
}) {
  const data = useAccountData();
  const toast = useToast();
  const chat = useChat(pairId, roomId);
  /** 캐릭터 프로필 사진 (없으면 이름 첫 글자) */
  const photo = data?.characters.find(
    (c) => c.id === data.pairs.find((p) => p.id === pairId)?.characterId,
  )?.photoId;
  /** 대화방 서랍. 머리를 누르면 목록, 날짜 구분선을 누르면 달력으로 연다 */
  const [sheet, setSheet] = useState<SheetView | null>(null);
  /** 날짜로 가기로 고른 날 (그 구분선이 잠깐 빛난다) */
  const [flash, setFlash] = useState<Timestamp | null>(null);
  const flashTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 열 때 한 번만
  useEffect(() => {
    if (jumpDay !== undefined) jump(startOfDay(jumpDay));
  }, []);
  const jump = (day: Timestamp) => {
    setSheet(null);
    setFlash(day);
    requestAnimationFrame(() =>
      document
        .getElementById(`ms-day-${day}`)
        ?.scrollIntoView({ block: "start", behavior: "smooth" }),
    );
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 1600);
  };
  const [menu, setMenu] = useState<MessageId | null>(null);
  /** 오류 안내의 "AI 설정": 대화방을 떠나지 않고 위에 겹쳐 연다 */
  const [settings, setSettings] = useState<false | "ai" | "usage">(false);
  /** 비용 한도를 "멈추기"로 정했고 다 썼으면 머리 밑에 얇은 줄 (시안 C1) */
  const stopped = useSpend().blocks;
  const ai = useAiSettings();

  const room = data?.rooms.find((r) => r.id === roomId);
  const hasInitiative = !!data && messagesOf(data, roomId).some((m) => m.initiative);
  /** 행동 묘사 (C-14): 페어 편집에서 끄면 몸짓 부분 없이 말만 보여 준다 */
  const acts = actsOn(data?.pairs.find((p) => p.id === pairId));
  const title = roomTitle(room?.title ?? "");
  const target = menu
    ? chat.rows.find((r) => r.kind === "message" && r.message.id === menu)
    : undefined;
  const lastRow = chat.rows[chat.rows.length - 1];
  const typingCont =
    lastRow?.kind === "message" && !lastRow.mine && Date.now() - lastRow.message.sentAt < 60_000;

  const doMessage = (what: MessageDo) => {
    const id = menu;
    setMenu(null);
    if (!id || target?.kind !== "message") return;
    if (what === "regenerate") chat.regenerate();
    if (what === "delete") chat.remove(id);
    if (what === "copy") {
      void navigator.clipboard?.writeText(plainActs(target.message.text, acts));
      toast(COPY.copied);
    }
  };

  /** 오류 안내 옆 버튼: 한도는 AI 회사 페이지(새 창), 나머지는 AI 설정 */
  const onErrorSub = () => {
    if (chat.error === "limit") {
      window.open(PROVIDERS[ai.provider].limitPageUrl, "_blank", "noopener,noreferrer");
    } else setSettings("ai");
  };

  /** 대화방 하나를 글 파일로 내려받기 (C-11) */
  const exportRoom = (id: RoomId) => {
    if (!data) return;
    const r = data.rooms.find((x) => x.id === id);
    const text = exportText(messagesOf(data, id), {
      me: COPY.me,
      character: name,
      photo: COPY.photo,
    });
    downloadText(`${name} - ${roomTitle(r?.title ?? "")}.txt`, text);
    toast(COPY.exported);
  };

  return (
    <div className="ms-screen ms-chat" data-look={look} data-photo={backdrop ? true : undefined}>
      {backdrop}
      <StatusBar now={now} battery={battery} />
      <header className="ms-chat-head">
        <button
          type="button"
          className="ms-round glass-button tap"
          aria-label={COPY.back}
          onClick={onBack}
        >
          <Icon name="chevronLeft" size={22} stroke={1.9} />
        </button>
        <button
          type="button"
          className="ms-chat-title tap"
          aria-haspopup="dialog"
          aria-label={COPY.openRooms(title)}
          onClick={() => setSheet({ kind: "list" })}
        >
          {/* 가운데에 프로필 + "이름 · 대화방 이름 >" (시안 E2) */}
          <Avatar name={name} photo={photo} size={30} radius={9} />
          <span className="ms-chat-room">
            <span className="ms-chat-name">{name}</span>
            <span aria-hidden="true">·</span>
            {title}
            <Icon name="chevronRight" size={12} stroke={2.2} />
          </span>
        </button>
        <span className="ms-round-gap" aria-hidden="true" />
      </header>
      {stopped && (
        <div className="ms-spend-stop" role="status">
          <span className="ms-spend-dot" aria-hidden="true" />
          <span className="ms-spend-text">{COPY.spendStop}</span>
          <button type="button" className="ms-spend-go tap" onClick={() => setSettings("usage")}>
            {COPY.spendChange}
          </button>
        </div>
      )}

      <div className="ms-log">
        <div role="log" aria-label={COPY.log(name)} className="ms-log-inner">
          {chat.rows.map((row) =>
            row.kind === "day" ? (
              <DayDivider
                key={row.key}
                id={`ms-day-${startOfDay(row.at)}`}
                label={row.label}
                flash={flash === startOfDay(row.at)}
                onPick={() => setSheet({ kind: "cal", at: row.at })}
              />
            ) : (
              <MessageRow
                key={row.key}
                row={row}
                name={name}
                photo={photo}
                unseen={chat.unseen.has(row.message.id)}
                fresh={chat.isFresh(row.message)}
                acts={acts}
                onMenu={() => !chat.busy && setMenu(row.message.id)}
              />
            ),
          )}
          {chat.phase === "typing" && <TypingRow name={name} photo={photo} cont={typingCont} />}
          {/* 비용 한도로 멈춘 것은 카드 대신 머리 밑 줄로 알린다 */}
          {chat.error && chat.error !== "budget" && (
            <ErrorCard kind={chat.error} onSub={onErrorSub} onRetry={chat.retry} />
          )}
          {/* 먼저 톡을 받은 방에서만 알림 권하기 (I-06, 시안 F1 장면 2) */}
          {hasInitiative && <PushChatCard name={name} />}
        </div>
      </div>

      <Composer
        busy={chat.busy}
        onSend={chat.send}
        onStop={chat.stop}
        onPhoto={() => !chat.busy && setSheet({ kind: "photo" })}
      />

      <Presence value={sheet}>
        {(sheet) => (
          <RoomSheet
            phoneId={phoneId}
            pairId={pairId}
            name={name}
            current={roomId}
            now={now}
            start={sheet}
            onPick={(id) => {
              setSheet(null);
              onSwitch(id);
            }}
            onJump={jump}
            onExport={exportRoom}
            onToast={toast}
            onClose={() => setSheet(null)}
            onSendPhoto={(ref) => {
              setSheet(null);
              chat.send("", [ref]);
            }}
          />
        )}
      </Presence>
      {target?.kind === "message" && (
        <MessageMenu
          message={target.message}
          mine={target.mine}
          canRegenerate={!chat.busy && chat.isLastReply(target.message.id)}
          acts={acts}
          onDo={doMessage}
          onClose={() => setMenu(null)}
        />
      )}
      {settings &&
        createPortal(
          <AiSettings
            start={settings === "usage" ? "usage" : undefined}
            onBack={() => setSettings(false)}
          />,
          document.body,
        )}
    </div>
  );
}
