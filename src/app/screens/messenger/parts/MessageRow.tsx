import { usePhotoUrl } from "@app/photos";
import { Avatar } from "@app/ui";
import { plainActs, splitActs } from "@core/acts";
import type { ChatRow } from "@core/chat";
import { parsePhotoRef } from "@core/photos";
import { COPY } from "../copy";
import { useLongPress } from "./useLongPress";

type MessageItem = Extract<ChatRow, { kind: "message" }>;

/** 날짜 구분선 (C-03). 누르면 그날 달력으로 (C-13) */
export function DayDivider({
  id,
  label,
  flash,
  onPick,
}: {
  /** 날짜로 가기에서 이 줄로 옮길 때 쓰는 이름 */
  id: string;
  label: string;
  /** 방금 달력에서 고른 날이면 잠깐 빛난다 */
  flash: boolean;
  onPick: () => void;
}) {
  return (
    <div className="ms-day" id={id} data-flash={flash || undefined}>
      <button
        type="button"
        className="ms-day-pill glass-button tap"
        onClick={onPick}
        aria-label={COPY.dayHint(label)}
      >
        {label}
      </button>
    </div>
  );
}

/** 말풍선 한 줄: 사진 자리 · 말풍선 · (읽음 "1" · 보낸 시각) */
export function MessageRow({
  row,
  name,
  photo: face,
  unseen,
  fresh,
  acts,
  onMenu,
}: {
  row: MessageItem;
  name: string;
  /** 캐릭터 프로필 사진 */
  photo?: string | null;
  /** 캐릭터가 아직 안 읽음 → "1" */
  unseen: boolean;
  /** 방금 생긴 말풍선 → 떠오르며 나타남 */
  fresh: boolean;
  /** 행동 묘사(*별표*)를 보여 주는지 (C-14). 끄면 몸짓 부분 없이 말만 */
  acts: boolean;
  onMenu: () => void;
}) {
  const press = useLongPress(onMenu);
  const m = row.message;
  const photo = m.photoIds.length > 0;
  return (
    <div
      className="ms-row"
      data-mine={row.mine}
      data-first={row.first}
      data-last={row.last}
      data-fresh={fresh || undefined}
    >
      {!row.mine && (
        <Avatar name={name} photo={face} size={34} radius={10} className="ms-row-avatar" />
      )}
      <div className="ms-row-body">
        {/* 캐릭터 이름은 묶음 첫 줄에 한 번만 (시안 E2) */}
        {!row.mine && row.first && (
          <span className="ms-row-name" aria-hidden="true">
            {name}
          </span>
        )}
        <div className="ms-row-line">
          <button
            type="button"
            className={photo ? "ms-photo" : "ms-bubble"}
            aria-label={`${row.mine ? COPY.me : name}: ${photo ? COPY.photo : plainActs(m.text, acts)} ${row.time}. ${COPY.bubbleHint}`}
            {...press}
          >
            {photo ? (
              <PhotoImage refId={m.photoIds[0] ?? ""} />
            ) : (
              <BubbleText text={m.text} acts={acts} />
            )}
          </button>
          <span className="ms-meta num">
            {unseen && <span className="ms-unseen">1</span>}
            {row.time && <span>{row.time}</span>}
          </span>
        </div>
      </div>
    </div>
  );
}

/** 사진 말풍선 안 사진 (C-07). 사진첩에서 지운 사진이면 폰 색 바탕만 남는다 */
export function PhotoImage({ refId }: { refId: string }) {
  const at = parsePhotoRef(refId);
  const url = usePhotoUrl(at?.phoneId ?? "", at?.id ?? null, "thumb");
  return url ? <img className="ms-photo-img" src={url} alt="" draggable={false} /> : null;
}

/** 말풍선 글. *별표* 부분은 별표를 떼고 흐린 기울임 글씨로 (시안 F9) */
export function BubbleText({ text, acts }: { text: string; acts: boolean }) {
  return (
    <>
      {splitActs(text, acts).map((p, i) =>
        p.act ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: 같은 글에서 조각 순서는 바뀌지 않는다
          <em key={i} className="ms-act">
            {p.text}
          </em>
        ) : (
          p.text
        ),
      )}
    </>
  );
}

/** 입력 중 표시 (C-05) */
export function TypingRow({
  name,
  photo,
  cont,
}: {
  name: string;
  photo?: string | null;
  cont: boolean;
}) {
  return (
    <div
      className="ms-row"
      data-first={!cont}
      data-last="true"
      data-fresh
      role="status"
      aria-label={COPY.typing(name)}
    >
      <Avatar name={name} photo={photo} size={34} radius={10} className="ms-row-avatar" />
      <div className="ms-row-body">
        {!cont && (
          <span className="ms-row-name" aria-hidden="true">
            {name}
          </span>
        )}
        <span className="ms-bubble ms-typing" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    </div>
  );
}
