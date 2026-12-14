import { useAccountData } from "@app/state";
import { Avatar, chime } from "@app/ui";
import { actsOn, plainActs } from "@core/acts";
import type { RoomId } from "@core/types";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { type Arrival, onArrival, roomTitle } from "../messenger";
import "./banner.css";

/** 저절로 사라지기까지 (시안 P1) */
/** 배너가 머무는 시간 (시안 M3: 3초 뒤 올라감) */
const SHOW_MS = 3000;
/** 이만큼 위로 밀면 치운다 */
const DISMISS_PX = 30;

interface Shown {
  arrival: Arrival;
  /** 같은 사람이 이어서 보낸 개수 */
  count: number;
  /** 글이 바뀔 때마다 떠오르는 움직임을 다시 준다 */
  key: number;
}

/**
 * 새 메시지 배너 (P-08, 시안 P1). 대화방 밖에 있을 때 답장이 오면 위에서 내려오고 "띵" 소리가 난다.
 * 누르면 그 대화방으로, 위로 밀면 치우고, 5초 뒤 저절로 사라진다.
 * 같은 대화방에서 이어서 오면 배너는 그대로 두고 글과 빨간 개수만 바뀐다.
 * 폰 설정(시안 L1)에서 배너(on)와 알림음(sound)을 따로 끌 수 있다.
 */
export function NewMessageBanner({
  onOpen,
  on = true,
  sound = true,
}: {
  onOpen: (roomId: RoomId) => void;
  on?: boolean;
  sound?: boolean;
}) {
  const data = useAccountData();
  /** 듣는 함수는 처음 한 번만 만들어서, 설정은 ref로 본다 */
  const prefs = useRef({ on, sound });
  prefs.current = { on, sound };
  const [shown, setShown] = useState<Shown | null>(null);
  const [visible, setVisible] = useState(false);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const hideTimer = useRef(0);
  const drag = useRef({ y0: 0, moved: false });
  /** 듣는 함수 안에서 "지금 떠 있는지"를 보려고 */
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const arm = () => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setVisible(false), SHOW_MS);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 한 번만 듣기 시작한다
  useEffect(() => {
    const stop = onArrival((arrival) => {
      if (prefs.current.sound) chime();
      if (!prefs.current.on) return;
      setShown((cur) => ({
        arrival,
        count:
          cur && visibleRef.current && cur.arrival.roomId === arrival.roomId ? cur.count + 1 : 1,
        key: (cur?.key ?? 0) + 1,
      }));
      setVisible(true);
      setDy(0);
      arm();
    });
    return () => {
      stop();
      window.clearTimeout(hideTimer.current);
    };
  }, []);
  if (!data || !shown || !on) return null;
  const { arrival, count } = shown;
  const pair = data.pairs.find((p) => p.id === arrival.pairId);
  const who = data.characters.find((c) => c.id === pair?.characterId);
  const name = who?.name ?? "";
  const room = data.rooms.find((r) => r.id === arrival.roomId);
  const text = plainActs(arrival.text, actsOn(pair));

  return (
    <div
      className="nb"
      role="status"
      aria-live="polite"
      data-show={visible}
      data-drag={dragging || undefined}
      style={visible ? ({ "--nb-y": `${Math.min(0, dy)}px` } as CSSProperties) : undefined}
    >
      <button
        type="button"
        className="nb-card"
        tabIndex={visible ? 0 : -1}
        aria-label={`${name}의 새 메시지: ${text}. 누르면 대화방으로 가요`}
        onClick={() => {
          if (drag.current.moved) return;
          setVisible(false);
          onOpen(arrival.roomId);
        }}
        onPointerDown={(e) => {
          drag.current = { y0: e.clientY, moved: false };
          window.clearTimeout(hideTimer.current);
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const d = e.clientY - drag.current.y0;
          if (Math.abs(d) > 6) {
            drag.current.moved = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          // 위로는 손을 따라오고, 아래로는 조금만
          setDy(d < 0 ? d : d * 0.15);
        }}
        onPointerUp={() => {
          if (!dragging) return;
          setDragging(false);
          if (dy < -DISMISS_PX) setVisible(false);
          else {
            setDy(0);
            arm();
          }
          window.setTimeout(() => {
            drag.current.moved = false;
          }, 0);
        }}
        onPointerCancel={() => {
          setDragging(false);
          setDy(0);
          arm();
        }}
      >
        <span className="nb-row">
          <span className="nb-face">
            <Avatar name={name} photo={who?.photoId} size={38} radius={10} />
            <span className="nb-app" aria-hidden="true">
              <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8.5L6 20.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
              </svg>
            </span>
          </span>
          <span className="nb-body">
            <span className="nb-head">
              <span className="nb-name">{name}</span>
              <span className="nb-room">{roomTitle(room?.title ?? "")}</span>
              <span className="nb-when">지금</span>
            </span>
            <span key={shown.key} className="nb-text">
              {text}
            </span>
          </span>
          {count > 1 && (
            <span className="nb-count num" aria-hidden="true">
              {count}
            </span>
          )}
        </span>
        <span className="nb-grab" aria-hidden="true" />
      </button>
    </div>
  );
}
