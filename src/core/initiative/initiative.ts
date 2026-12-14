import type { Depth, ProviderId } from "@core/ai";
import {
  type BudgetLimits,
  type BudgetUsage,
  canSendInitiative,
  type LimitChoice,
  parseLimitChoice,
} from "@core/budget";
import type {
  AccountData,
  InitiativeLevel,
  Message,
  Pair,
  PairId,
  RoomId,
  Timestamp,
} from "@core/types";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/**
 * 빈도마다 "마지막 메시지 뒤 이만큼 조용하면 먼저 톡". 실제로는 ±20% 흔들어서 보낸다.
 * 가끔 ≈ 하루 1~2번, 보통 ≈ 하루 3~4번, 자주 ≈ 하루 6~8번 (방해 금지 시간 빼고)
 */
export const INITIATIVE_GAP_MS: Record<Exclude<InitiativeLevel, "off">, number> = {
  rare: 8 * HOUR,
  normal: 4 * HOUR,
  often: 90 * MIN,
};

/** 내가 답하지 않은 먼저 톡이 이만큼 쌓이면 내가 말할 때까지 더 보내지 않는다 (비용·귀찮음 막기) */
export const MAX_UNANSWERED = 2;

/** 이만큼 내가 말이 없었으면 "오래 비웠을 때"로 본다 (I-03) */
const AWAY_AFTER = DAY;

/**
 * 먼저 톡의 느낌 (I-03).
 * - lull: 대화가 자연스럽게 멈춘 뒤 먼저 말 걸기
 * - noReply: 먼저 보낸 톡에 아직 답이 없을 때 한 번 더
 * - away: 내가 오래(하루 넘게) 오지 않았을 때 안부
 */
export interface InitiativeCue {
  kind: "lull" | "noReply" | "away";
  /** 마지막 메시지(away면 내 마지막 메시지) 뒤로 지난 시간 */
  quietFor: number;
}

export interface InitiativePlan {
  pairId: PairId;
  roomId: RoomId;
  /** 이 시각이 지나면 보낸다 */
  at: Timestamp;
  /** 마지막 메시지 번호. 보내기 직전에 다시 계산해서 달라졌으면 보내지 않는다 */
  afterId: string;
  unanswered: number;
}

/** offsetMin: 이 사람의 시간대 (한국은 +540). 서버에서도 같은 답이 나오게 기기 시간대에 기대지 않는다 */
export function localHour(t: Timestamp, offsetMin: number): number {
  return new Date(t + offsetMin * MIN).getUTCHours();
}

function localDayStart(t: Timestamp, offsetMin: number): Timestamp {
  const shifted = t + offsetMin * MIN;
  return shifted - (shifted % DAY) - offsetMin * MIN;
}

/** 방해 금지 시간인가. { from: 23, to: 7 }처럼 자정을 넘어가도 된다. from과 to가 같으면 끈 것 */
export function isQuietHour(quiet: Pair["quietHours"], hour: number): boolean {
  if (!quiet || quiet.from === quiet.to) return false;
  return quiet.from < quiet.to
    ? hour >= quiet.from && hour < quiet.to
    : hour >= quiet.from || hour < quiet.to;
}

/** 방해 금지 시간에 걸리면 끝나는 시각(정각)으로 미룬다 */
function afterQuiet(t: Timestamp, quiet: Pair["quietHours"], offsetMin: number): Timestamp {
  let at = t;
  // 한 시간씩 넘기며 찾는다 (최대 하루)
  for (let i = 0; i < 24 && isQuietHour(quiet, localHour(at, offsetMin)); i++) {
    at = at - ((at + offsetMin * MIN) % HOUR) + HOUR;
  }
  return at;
}

/** 같은 입력이면 늘 같은 0~1 값 (기기를 새로 열어도 보낼 시각이 바뀌지 않게) */
function seeded(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

function pairMessages(data: AccountData, pairId: PairId): Message[] {
  const rooms = new Set(data.rooms.filter((r) => r.pairId === pairId).map((r) => r.id));
  return data.messages
    .filter((m) => rooms.has(m.roomId) && !m.deleted)
    .sort((a, b) => a.sentAt - b.sentAt);
}

/**
 * 이 페어의 다음 먼저 톡 계획. 보내지 않을 때는 null:
 * 끔, 아직 대화가 하나도 없음, 답 없는 먼저 톡이 MAX_UNANSWERED개 쌓임.
 * 마지막 메시지가 있던 대화방으로 보낸다.
 */
export function planInitiative(
  data: AccountData,
  pairId: PairId,
  offsetMin: number,
): InitiativePlan | null {
  const pair = data.pairs.find((p) => p.id === pairId);
  if (!pair || pair.initiative === "off") return null;
  const messages = pairMessages(data, pairId);
  const last = messages[messages.length - 1];
  if (!last) return null;
  let unanswered = 0;
  for (let i = messages.length - 1; i >= 0 && messages[i]?.sender !== "me"; i--) {
    if (messages[i]?.initiative) unanswered++;
  }
  if (unanswered >= MAX_UNANSWERED) return null;
  // 답이 없을수록 간격을 두 배씩 늘린다
  const base = INITIATIVE_GAP_MS[pair.initiative] * 2 ** unanswered;
  const jitter = 0.8 + seeded(`${pairId}:${last.id}`) * 0.4;
  const at = afterQuiet(last.sentAt + base * jitter, pair.quietHours, offsetMin);
  return { pairId, roomId: last.roomId, at, afterId: last.id, unanswered };
}

/** 지금 보내도 되는지 (계획 시각이 지났고, 지금이 방해 금지 시간이 아님) */
export function readyNow(
  plan: InitiativePlan,
  pair: Pair,
  now: Timestamp,
  offsetMin: number,
): boolean {
  return plan.at <= now && !isQuietHour(pair.quietHours, localHour(now, offsetMin));
}

/** 지금 보낼 먼저 톡의 느낌 (I-03) */
export function cueFor(data: AccountData, plan: InitiativePlan, now: Timestamp): InitiativeCue {
  const messages = pairMessages(data, plan.pairId);
  const last = messages[messages.length - 1];
  const lastMe = [...messages].reverse().find((m) => m.sender === "me");
  const sinceMe = now - (lastMe?.sentAt ?? messages[0]?.sentAt ?? now);
  if (sinceMe >= AWAY_AFTER) return { kind: "away", quietFor: sinceMe };
  return {
    kind: plan.unanswered > 0 ? "noReply" : "lull",
    quietFor: now - (last?.sentAt ?? now),
  };
}

/** 오늘(그 사람 시간대 기준) 보낸 먼저 톡 횟수. 먼저 톡 하나의 첫 말풍선에만 표시가 있다 */
export function dayUsage(
  data: AccountData,
  pairId: PairId,
  now: Timestamp,
  offsetMin: number,
): BudgetUsage {
  const from = localDayStart(now, offsetMin);
  const pairRooms = new Set(data.rooms.filter((r) => r.pairId === pairId).map((r) => r.id));
  let pairToday = 0;
  let accountToday = 0;
  for (const m of data.messages) {
    if (!m.initiative || m.sentAt < from || m.sentAt > now) continue;
    accountToday++;
    if (pairRooms.has(m.roomId)) pairToday++;
  }
  return { pairToday, accountToday };
}

/** 지난 시간을 지시문용 글로: "40분", "3시간", "2일" */
export function formatGap(ms: number): string {
  if (ms < HOUR) return `${Math.max(1, Math.round(ms / MIN))}분`;
  if (ms < DAY) return `${Math.round(ms / HOUR)}시간`;
  return `${Math.round(ms / DAY)}일`;
}

/**
 * ② 내 서버가 먼저 톡을 만들 때 쓰는 설정 (I-05). 기기의 AI 설정에서 키를 뺀 것과 시간대.
 * 키는 이미 서버에 잠겨 있다 (A-08). 화면이 AI 설정을 바꾸거나 열릴 때 서버에 알려 준다.
 */
export interface FirstTalkSettings {
  provider: ProviderId;
  model: string;
  depth: Depth;
  /** 시간대 (분, 한국 +540). 방해 금지 시간과 "오늘"을 여기에 맞춘다 */
  offsetMin: number;
  /** 하루 한도 (I-07). 설정 화면에서 바꾼다 */
  limits: LimitChoice;
}

/** 받은 값을 확인한다. 모양이 틀리면 null */
export function parseFirstTalkSettings(v: unknown): FirstTalkSettings | null {
  if (typeof v !== "object" || v === null) return null;
  const o = v as Record<string, unknown>;
  const provider = o.provider === "claude" || o.provider === "gemini" ? o.provider : null;
  const model = typeof o.model === "string" ? o.model.trim() : "";
  const depth = o.depth === "off" || o.depth === "normal" || o.depth === "deep" ? o.depth : null;
  const offsetMin = typeof o.offsetMin === "number" ? Math.round(o.offsetMin) : Number.NaN;
  if (!provider || !model || model.length > 120 || !/^[\w.:-]+$/.test(model) || !depth) return null;
  if (!Number.isFinite(offsetMin) || Math.abs(offsetMin) > 14 * 60) return null;
  return { provider, model, depth, offsetMin, limits: parseLimitChoice(o.limits) };
}

/** 지금 보낼 페어들 (계획 시각이 지났고, 방해 금지 시간이 아니고, 한도가 남음) */
export function duePlans(
  data: AccountData,
  offsetMin: number,
  now: Timestamp,
  limits: BudgetLimits,
): InitiativePlan[] {
  const out: InitiativePlan[] = [];
  for (const pair of data.pairs) {
    const plan = planInitiative(data, pair.id, offsetMin);
    if (!plan || !readyNow(plan, pair, now, offsetMin)) continue;
    if (!canSendInitiative(dayUsage(data, pair.id, now, offsetMin), limits).allowed) continue;
    out.push(plan);
  }
  return out;
}

/**
 * 다음에 깨어나 살펴볼 시각 (② 서버 알람). 보낼 페어가 하나도 없으면 null.
 * 방해 금지 시간이면 끝날 때로, 오늘 한도를 다 썼으면 다음 날로 미룬다.
 */
export function nextWakeAt(
  data: AccountData,
  offsetMin: number,
  now: Timestamp,
  limits: BudgetLimits,
): Timestamp | null {
  let best: Timestamp | null = null;
  for (const pair of data.pairs) {
    const plan = planInitiative(data, pair.id, offsetMin);
    if (!plan) continue;
    let t = afterQuiet(Math.max(plan.at, now), pair.quietHours, offsetMin);
    if (!canSendInitiative(dayUsage(data, pair.id, t, offsetMin), limits).allowed) {
      t = afterQuiet(localDayStart(t, offsetMin) + DAY, pair.quietHours, offsetMin);
    }
    if (best === null || t < best) best = t;
  }
  return best;
}

/** 오늘 닿은 한도 (I-08). 계정 전체가 먼저, 그다음 이 폰의 페어 중 처음 닿은 것 */
export type CapReached =
  | { kind: "total"; total: number }
  | { kind: "pair"; pairId: PairId; perPair: number };

export function capReached(
  data: AccountData,
  pairIds: readonly PairId[],
  now: Timestamp,
  offsetMin: number,
  limits: BudgetLimits,
): CapReached | null {
  for (const pairId of pairIds) {
    const d = canSendInitiative(dayUsage(data, pairId, now, offsetMin), limits);
    if (d.allowed) continue;
    if (d.reason === "account-limit" && limits.perAccountPerDay !== null)
      return { kind: "total", total: limits.perAccountPerDay };
    if (d.reason === "pair-limit" && limits.perPairPerDay !== null)
      return { kind: "pair", pairId, perPair: limits.perPairPerDay };
  }
  return null;
}

/** 오늘(그 사람 시간대) 계정 전체 먼저 톡 횟수 */
export function usedToday(data: AccountData, now: Timestamp, offsetMin: number): number {
  const from = localDayStart(now, offsetMin);
  return data.messages.filter((m) => m.initiative && m.sentAt >= from && m.sentAt <= now).length;
}
