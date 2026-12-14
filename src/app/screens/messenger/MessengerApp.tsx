import { useCommonImage } from "@app/photos";
import { ChatPhoto, usePresence } from "@app/shell";
import { useAccountData, useActions, useBackLayer } from "@app/state";
import { kakaoAttrs, kakaoVars } from "@app/theme";
import { roomsOf } from "@core/chat";
import { chatColorsOf, chatThemeOf, chatVars, isLight, kakaoLookOf } from "@core/themes";
import type { PairId, Phone, RoomId, Timestamp } from "@core/types";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { COPY } from "./copy";
import { ChatRoom } from "./parts/ChatRoom";
import { FriendList } from "./parts/FriendList";
import "./messenger.css";

/**
 * 메신저 앱. 친구 목록 → 대화방. 폰 홈 화면의 메신저 아이콘으로 연다.
 * 나가기(홈으로)는 폰 틀의 홈 바가 맡는다.
 */
export function MessengerApp({
  phone,
  now,
  battery,
  startPair = null,
  jump = null,
  onRoom,
}: {
  phone: Phone;
  now: number;
  battery: number | null;
  /** 처음부터 이 페어의 가장 최근 대화방을 연다 */
  startPair?: string | null;
  /** 처음부터 이 대화방의 그날로 간다 (달력 앱의 "그날 대화 보기") */
  jump?: { roomId: RoomId; day?: Timestamp } | null;
  /** 연 페어 대화방이 바뀔 때 (친구 목록이면 null). 주소창에 적는 데 쓴다 */
  onRoom?: (pairId: string | null) => void;
}) {
  const data = useAccountData();
  const actions = useActions();
  const [open, setOpen] = useState<{ pairId: PairId; roomId: RoomId } | null>(() => {
    const jumpPair = jump && data?.rooms.find((r) => r.id === jump.roomId)?.pairId;
    if (jump && jumpPair) return { pairId: jumpPair, roomId: jump.roomId };
    const pairId = startPair as PairId | null;
    const roomId = pairId && data ? roomsOf(data, pairId)[0]?.id : undefined;
    return pairId && roomId ? { pairId, roomId } : null;
  });
  // 뒤로 가는 동안(340ms) 대화방을 남겨 둔다. 처음부터 열린 대화방은 밀려 들어오지 않는다
  const [shown, leaving] = usePresence(open, 340);
  // 뒤로 가기 = 대화방에서 친구 목록으로
  useBackLayer(open !== null, () => setOpen(null));
  const initial = useRef(open);
  const report = useRef(onRoom);
  report.current = onRoom;
  const openPair = open?.pairId ?? null;
  useEffect(() => report.current?.(openPair), [openPair]);
  const name = (pairId: PairId) => {
    const pair = data?.pairs.find((p) => p.id === pairId);
    return data?.characters.find((c) => c.id === pair?.characterId)?.name ?? "";
  };

  // 채팅방 테마 (M2): 이 폰의 모든 대화방에 같은 테마. 기본이면 폰 색 그대로
  // 배경 사진(M4)이 있으면 어둡게 깐 사진 위라 어두운 바탕으로 본다
  const theme = chatThemeOf(phone);
  const colors = chatColorsOf(theme);
  const photo = theme.photo;
  // 카카오톡 테마 파일에서 불러온 그림 모양 (말풍선 그림 · 바탕 그림 · 기본 프로필)
  const kakao = kakaoLookOf(theme);
  const kakaoBg = useCommonImage(kakao?.bgImageId);
  const look = photo ? "dark" : colors ? (isLight(colors.bg) ? "light" : "dark") : undefined;

  return (
    <div
      className="ms chat-theme"
      data-chat={open !== null}
      {...kakaoAttrs(kakao, kakaoBg)}
      style={{ ...(chatVars(colors, !!photo) as CSSProperties), ...kakaoVars(kakao, kakaoBg) }}
    >
      <div
        inert={open !== null}
        className="ms-friends-wrap mo-under"
        data-covered={!!shown && !leaving}
      >
        <FriendList
          phone={phone}
          now={now}
          battery={battery}
          onOpen={(f) =>
            setOpen({
              pairId: f.pairId,
              roomId: f.roomId ?? actions.createRoom(f.pairId, COPY.newRoom),
            })
          }
        />
      </div>
      {shown && (
        <div
          className={
            shown === initial.current && !leaving ? "ms-chat-wrap" : "ms-chat-wrap mo-push"
          }
          data-leaving={leaving || undefined}
          inert={leaving}
        >
          <ChatRoom
            key={shown.roomId}
            phoneId={phone.id}
            pairId={shown.pairId}
            roomId={shown.roomId}
            name={name(shown.pairId)}
            look={look}
            backdrop={photo ? <ChatPhoto phone={phone} photo={photo} /> : undefined}
            now={now}
            battery={battery}
            onBack={() => setOpen(null)}
            onSwitch={(roomId) => setOpen({ ...shown, roomId })}
            jumpDay={jump?.roomId === shown.roomId ? jump.day : undefined}
          />
        </div>
      )}
    </div>
  );
}
