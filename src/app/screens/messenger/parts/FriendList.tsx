import { StatusBar } from "@app/shell";
import { useAccountData } from "@app/state";
import { Avatar, EmptyState } from "@app/ui";
import { actsOn, plainActs } from "@core/acts";
import { type FriendRow, listFriends } from "@core/chat";
import type { Phone } from "@core/types";
import { COPY } from "../copy";

/** 친구 목록 (C-01): 이 폰에 담긴 캐릭터. 누르면 가장 최근 대화방이 열린다 */
export function FriendList({
  phone,
  now,
  battery,
  onOpen,
}: {
  phone: Phone;
  now: number;
  battery: number | null;
  onOpen: (friend: FriendRow) => void;
}) {
  const data = useAccountData();
  const friends = data ? listFriends(data, phone, now) : [];
  return (
    <div className="ms-screen ms-friends">
      <StatusBar now={now} battery={battery} />
      <div className="ms-friends-head">
        <h1 className="ms-title">{COPY.title}</h1>
      </div>
      {friends.length === 0 ? (
        <EmptyState icon="person" text={COPY.noFriends} />
      ) : (
        <>
          <p className="ms-group-label num">{COPY.friendCount(friends.length)}</p>
          <ul className="ms-friend-list">
            {friends.map((f) => (
              <li key={f.pairId}>
                <button
                  type="button"
                  className="ms-friend"
                  onClick={() => onOpen(f)}
                  aria-label={[
                    f.name,
                    lastText(f, actsOn(data?.pairs.find((p) => p.id === f.pairId))),
                    f.when,
                    f.unread ? COPY.unreadBadge(f.unread) : "",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                >
                  <Avatar name={f.name} size={52} radius={16} photo={f.photo} />
                  <span className="ms-friend-body">
                    <span className="ms-friend-top">
                      <span className="ms-friend-name">
                        {f.name}
                        {f.roomCount > 1 && (
                          <span className="ms-friend-rooms">{COPY.roomCount(f.roomCount)}</span>
                        )}
                      </span>
                      <span className="ms-friend-when num" data-unread={f.unread > 0}>
                        {f.when}
                      </span>
                    </span>
                    <span className="ms-friend-bottom">
                      <span className="ms-friend-last">
                        {lastText(f, actsOn(data?.pairs.find((p) => p.id === f.pairId)))}
                      </span>
                      {f.unread > 0 && <span className="ms-badge num">{f.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="ms-hint">{COPY.friendHint}</p>
        </>
      )}
    </div>
  );
}

const lastText = (f: FriendRow, acts: boolean) =>
  f.last ? (f.last.photoIds.length ? COPY.photo : plainActs(f.last.text, acts)) : COPY.noMessages;
