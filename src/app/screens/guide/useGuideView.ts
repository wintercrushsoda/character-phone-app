import { useAiKeys, useAiSettings } from "@app/ai";
import { useGuide } from "@app/guide";
import {
  INSTALL_ENABLED,
  isStandalone,
  MANAGER_KEY,
  platformInfo,
  useInstalled,
} from "@app/install";
import { type PushState, usePushState } from "@app/push";
import { useAccountData } from "@app/state";
import { doneSteps, type GuideState, type WorkStep } from "@core/guide";
import type { AccountData, Character, Pair, Phone } from "@core/types";

/** 길잡이 화면이 보는 값 한 묶음 */
export interface GuideView {
  guide: GuideState;
  /** ② 첫 캐릭터를 길잡이 밖에서 이미 만들어 둠 (다시 열었을 때 완료로 본다) */
  madeBefore: boolean;
  data: AccountData;
  done: Record<WorkStep, boolean>;
  /** 길잡이가 다루는 페어: ②에서 만든 것, 없으면 첫 폰의 첫 페어 */
  pair: Pair | null;
  character: Character | null;
  /** 그 페어가 담긴 폰 (없으면 첫 폰) */
  phone: Phone | null;
  /** 화면 글에 넣을 캐릭터 이름 */
  name: string;
  push: PushState;
  /** 알림 카드를 보여 줄지 (아이폰 Safari·바로 쓰기·못 받는 브라우저는 숨긴다) */
  pushCard: boolean;
  /** 홈 화면 카드를 보여 줄지 (바로 쓰기는 설치가 없다) */
  homeCard: boolean;
  installed: boolean;
  iphone: boolean;
}

const FALLBACK_NAME = "캐릭터";

/** 예시로 넣은 것(캐릭터 하나·페어 하나)보다 많으면 사용자가 직접 만든 것이 있다 */
function hasOwnPair(data: AccountData): boolean {
  return data.pairs.length > 1 || data.characters.length > 1;
}

/** 가장 나중에 만든 페어 */
function newestPair(data: AccountData): Pair | undefined {
  return data.pairs.reduce<Pair | undefined>(
    (a, p) => (!a || p.startedAt > a.startedAt ? p : a),
    undefined,
  );
}

export function useGuideView(): GuideView | null {
  const guide = useGuide();
  const data = useAccountData();
  const ai = useAiSettings();
  const keys = useAiKeys();
  const push = usePushState();
  const installedFlag = useInstalled(MANAGER_KEY);
  if (!data) return null;

  const fromGuide = guide.pair ? data.pairs.find((p) => p.id === guide.pair?.pairId) : undefined;
  // 예시 폰은 캐릭터·페어가 하나씩이다. 그보다 많으면 길잡이 밖에서 이미 첫 캐릭터를 만든 것으로 본다
  const ownPair = !guide.redoChar && hasOwnPair(data) ? newestPair(data) : undefined;
  const made = fromGuide ?? ownPair;
  const firstPhone = data.phones[0] ?? null;
  const fallbackId = firstPhone?.pairIds[0];
  const pair = made ?? data.pairs.find((p) => p.id === fallbackId) ?? null;
  const phone = (pair && data.phones.find((p) => p.pairIds.includes(pair.id))) || firstPhone;
  const character = pair ? (data.characters.find((c) => c.id === pair.characterId) ?? null) : null;

  const iphone = platformInfo().platform === "iphone";
  const pushCard = push !== "ios" && push !== "quick" && push !== "unsupported";
  const homeCard = INSTALL_ENABLED;
  const installed = installedFlag || isStandalone();

  const done = doneSteps(guide, {
    keySet: keys[ai.provider].set,
    pairAlive: !!made,
    pushOk: !pushCard || push === "granted",
    homeOk: !homeCard || installed,
  });

  return {
    guide,
    madeBefore: !fromGuide && !!ownPair,
    data,
    done,
    pair,
    character,
    phone,
    name: character?.name || FALLBACK_NAME,
    push,
    pushCard,
    homeCard,
    installed,
    iphone,
  };
}
