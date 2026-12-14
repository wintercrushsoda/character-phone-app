import { getLimitChoice, loadServerLimits, SERVER_MODE, shareFirstTalkSettings } from "@app/ai";
import { useActions, useReadAccount, useReplySource } from "@app/state";
import { canSendInitiative, limitsOf } from "@core/budget";
import { splitReply } from "@core/chat";
import { cueFor, dayUsage, planInitiative, readyNow } from "@core/initiative";
import type { PairId, PhoneId } from "@core/types";
import { useEffect } from "react";
import { CHAT_TIMING } from "./timing";
import { arrivalListeners, background, viewing } from "./useChat";

/** 이만큼마다 "먼저 톡 보낼 때가 됐나" 본다 */
const CHECK_MS = 30_000;
/** 폰을 연 직후에는 바로 보내지 않는다 (열자마자 톡이 오면 어색하다) */
const WARMUP_MS = 60_000;
/** AI 오류로 못 보냈으면 이만큼 쉬었다가 다시 해 본다 */
const RETRY_MS = 30 * 60_000;

/** 이 사람의 시간대 (분). 방해 금지 시간과 "오늘"을 여기에 맞춘다 */
const offsetMin = () => -new Date().getTimezoneOffset();

/**
 * 먼저 톡 (I-04, ① 바로 쓰기). ② 내 서버에서는 서버 알람이 보내므로(I-05) 설정만 알려 주고 쉰다.
 * 폰을 열어 둔 동안 이 폰의 페어들을 살펴, 때가 된 페어에 캐릭터가 먼저 톡을 보낸다.
 * 대화방 밖이면 안 읽음으로 저장하고 새 메시지 배너·잠금화면 알림이 뜬다.
 * 화면에는 아무것도 그리지 않는다. 브라우저 탭을 여러 개 열어도 한 탭만 보낸다.
 */
export function FirstTalk({ phoneId }: { phoneId: PhoneId }) {
  const read = useReadAccount();
  const actions = useActions();
  const replies = useReplySource();

  useEffect(() => {
    if (SERVER_MODE) {
      // 다른 기기에서 바꾼 한도를 먼저 받고 나서 알린다 (옛 값으로 덮지 않게)
      void loadServerLimits().then(shareFirstTalkSettings);
      return;
    }
    const stop = new AbortController();
    const openedAt = Date.now();
    /** 못 보낸 페어 → 다시 해 볼 수 있는 시각 */
    const failedUntil = new Map<PairId, number>();
    let running = false;

    /** 보낼 때가 된 페어 하나를 고른다 */
    const pick = () => {
      const data = read();
      const now = Date.now();
      const phone = data?.phones.find((p) => p.id === phoneId);
      if (!data || !phone) return null;
      for (const pairId of phone.pairIds) {
        const pair = data.pairs.find((p) => p.id === pairId);
        const plan = pair && planInitiative(data, pairId, offsetMin());
        if (!pair || !plan || !readyNow(plan, pair, now, offsetMin())) continue;
        if ((failedUntil.get(pairId) ?? 0) > now) continue;
        // 내 말에 답장을 받는 중인 방은 건드리지 않는다
        if (background.has(plan.roomId)) continue;
        // 비용 한도 두 겹 (I-07). 넘으면 먼저 톡만 멈춘다
        if (
          !canSendInitiative(dayUsage(data, pairId, now, offsetMin()), limitsOf(getLimitChoice()))
            .allowed
        )
          continue;
        return { data, plan, now };
      }
      return null;
    };

    const send = async () => {
      const found = pick();
      if (!found) return;
      const { data, plan, now } = found;
      try {
        const text = await replies.reply({
          data,
          pairId: plan.pairId,
          roomId: plan.roomId,
          now,
          signal: stop.signal,
          cue: cueFor(data, plan, now),
        });
        if (stop.signal.aborted) return;
        // 받는 동안 내가 말을 했거나 다른 기기가 먼저 보냈으면 버린다
        const latest = read();
        const again = latest && planInitiative(latest, plan.pairId, offsetMin());
        if (!again || again.afterId !== plan.afterId) return;
        for (const [i, part] of splitReply(text).entries()) {
          if (i > 0) await new Promise((r) => setTimeout(r, CHAT_TIMING.partGap));
          if (stop.signal.aborted) return;
          const away = !viewing.get(plan.roomId);
          actions.addReply(plan.roomId, part, away, i === 0);
          if (away) {
            for (const listen of arrivalListeners)
              listen({ pairId: plan.pairId, roomId: plan.roomId, text: part });
          }
        }
      } catch {
        // 키가 없거나 AI 오류: 조용히 쉬었다가 다시 해 본다 (먼저 톡은 오류 카드를 띄우지 않는다)
        failedUntil.set(plan.pairId, Date.now() + RETRY_MS);
      }
    };

    const tick = async () => {
      if (running || stop.signal.aborted || Date.now() - openedAt < WARMUP_MS) return;
      running = true;
      try {
        // 같은 브라우저의 다른 탭이 보내는 중이면 건너뛴다
        if (navigator.locks) {
          await navigator.locks.request("first-talk", { ifAvailable: true }, (lock) =>
            lock ? send() : undefined,
          );
        } else await send();
      } finally {
        running = false;
      }
    };

    const id = window.setInterval(() => void tick(), CHECK_MS);
    return () => {
      stop.abort();
      window.clearInterval(id);
    };
  }, [phoneId, read, actions, replies]);

  return null;
}
