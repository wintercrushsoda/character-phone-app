import { pairIdOfRoom } from "@core/chat";
import { withRecap } from "@core/prompts";
import type { RoomId, SpendLimit, Timestamp } from "@core/types";
import { addUsage, pruneUsage, putUsageDay, type UsageEvent } from "@core/usage";
import type { AccountStore } from "./store";

/** AI 사용량·비용 한도·대화 요약을 바꾸는 동작 (actions.ts가 함께 내보낸다) */
export function createUsageActions(store: AccountStore) {
  return {
    /** AI를 한 번 부른 실제 사용량을 하루 묶음에 더한다 */
    recordUsage(e: UsageEvent) {
      store.change(
        (d) => {
          const days = d.usage ?? [];
          return { ...d, usage: pruneUsage(putUsageDay(days, addUsage(days, e)), e.at) };
        },
        { usage: true },
      );
    },

    /** 비용 한도 정하기·끄기 */
    setSpendLimit(limit: Omit<SpendLimit, "updatedAt"> | null) {
      store.change(
        (d) => ({ ...d, spendLimit: limit ? { ...limit, updatedAt: Date.now() } : null }),
        { usage: true },
      );
    },

    /** 대화방 앞부분 요약을 새로 붙인다 (지금 요약은 prev로 남는다) */
    saveRecap(roomId: RoomId, text: string, upToAt: Timestamp) {
      const d = store.getSnapshot();
      const pair = d ? pairIdOfRoom(d, roomId) : undefined;
      if (!pair || !text.trim()) return;
      store.change(
        (data) => ({
          ...data,
          rooms: data.rooms.map((r) => (r.id === roomId ? withRecap(r, text.trim(), upToAt) : r)),
        }),
        { pair },
      );
    },
  };
}
