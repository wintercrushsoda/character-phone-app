import { useLimitChoice } from "@app/ai";
import { firstTalkLimitHref, navigate, useAccountData } from "@app/state";
import { Icon } from "@app/ui";
import { limitsOf } from "@core/budget";
import { capReached } from "@core/initiative";
import { withTopic } from "@core/summary";
import type { PairId } from "@core/types";
import { useState } from "react";

/** 오늘 본 한도 알림 (하루 한 번만 띄운다) */
const SEEN_KEY = "cp.firstTalk.capSeen";

const T = {
  app: "캐릭터 폰",
  now: "지금",
  totalTitle: "오늘 먼저 톡을 다 썼어요",
  totalBody: (n: number) =>
    `하루 한도 ${n}번에 닿아서 자정까지 먼저 톡을 쉬어요. 대화는 그대로 할 수 있어요.`,
  pairTitle: (name: string, n: number) => `${name}의 먼저 톡이 오늘 ${n}번을 채웠어요`,
  pairBody: (name: string) =>
    `자정까지 ${withTopic(name)} 먼저 말을 걸지 않아요. 다른 페어는 그대로예요.`,
};

function readSeen(): string {
  try {
    return localStorage.getItem(SEEN_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * 한도에 닿았을 때 잠금화면 알림 (I-08, 시안 F1). "캐릭터 폰" 이름으로 하루 한 번.
 * 푸시는 보내지 않는다. 누르면 설정의 한도 칸으로 간다.
 */
export function CapNotice({ pairIds, now }: { pairIds: readonly PairId[]; now: number }) {
  const data = useAccountData();
  const limits = limitsOf(useLimitChoice());
  const [seen, setSeen] = useState(readSeen);
  const offset = -new Date(now).getTimezoneOffset();
  const cap = data ? capReached(data, pairIds, now, offset, limits) : null;
  if (!data || !cap) return null;
  const day = new Date(now).toDateString();
  const id = `${day}|${cap.kind}`;
  if (seen === id) return null;

  const pair = cap.kind === "pair" ? data.pairs.find((p) => p.id === cap.pairId) : undefined;
  const name = data.characters.find((c) => c.id === pair?.characterId)?.name ?? "";
  const title = cap.kind === "total" ? T.totalTitle : T.pairTitle(name, cap.perPair);
  const body = cap.kind === "total" ? T.totalBody(cap.total) : T.pairBody(name);

  const open = () => {
    try {
      localStorage.setItem(SEEN_KEY, id);
    } catch {
      // 저장이 막혀 있으면 이번만 숨긴다
    }
    setSeen(id);
    navigate(firstTalkLimitHref);
  };

  return (
    <button type="button" className="lock-cap glass-widget" onClick={open}>
      <span className="lock-cap-icon" aria-hidden="true">
        <Icon name="gauge" size={20} stroke={1.9} />
      </span>
      <span className="lock-cap-body">
        <span className="lock-cap-head">
          <span>{T.app}</span>
          <span>{T.now}</span>
        </span>
        <span className="lock-cap-title">{title}</span>
        <span className="lock-cap-text">{body}</span>
      </span>
    </button>
  );
}
