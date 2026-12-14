import { DEFAULT_LIMIT_CHOICE, DEFAULT_LIMITS } from "@core/budget";
import type { AccountData, Message, MessageId, Pair, PairId, RoomId } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  capReached,
  cueFor,
  dayUsage,
  formatGap,
  INITIATIVE_GAP_MS,
  isQuietHour,
  MAX_UNANSWERED,
  nextWakeAt,
  parseFirstTalkSettings,
  planInitiative,
  readyNow,
  usedToday,
} from "./initiative";

const KST = 540;
const H = 3_600_000;
/** 2026-12-14 12:00 (한국 시각) */
const NOON = Date.UTC(2026, 11, 14, 3, 0);
const P = "p1" as PairId;
const R = "r1" as RoomId;

let n = 0;
const msg = (sender: Message["sender"], sentAt: number, extra: Partial<Message> = {}): Message => ({
  id: `m${n++}` as MessageId,
  roomId: R,
  sender,
  text: "안녕",
  photoIds: [],
  sentAt,
  unread: false,
  deleted: false,
  ...extra,
});

const data = (messages: Message[], pair: Partial<Pair> = {}): AccountData =>
  ({
    pairs: [{ id: P, initiative: "normal", quietHours: null, ...pair }],
    rooms: [{ id: R, pairId: P, title: "", updatedAt: 0 }],
    messages,
  }) as unknown as AccountData;

describe("isQuietHour", () => {
  it("자정을 넘는 방해 금지 시간", () => {
    const q = { from: 23, to: 7 };
    expect(isQuietHour(q, 23)).toBe(true);
    expect(isQuietHour(q, 3)).toBe(true);
    expect(isQuietHour(q, 7)).toBe(false);
    expect(isQuietHour(q, 12)).toBe(false);
  });
  it("같은 날 안의 시간, 끈 것", () => {
    expect(isQuietHour({ from: 1, to: 8 }, 1)).toBe(true);
    expect(isQuietHour({ from: 1, to: 8 }, 0)).toBe(false);
    expect(isQuietHour(null, 3)).toBe(false);
    expect(isQuietHour({ from: 5, to: 5 }, 5)).toBe(false);
  });
});

describe("planInitiative", () => {
  it("빈도 시간 ±20% 뒤, 마지막 메시지가 있던 방으로", () => {
    const d = data([msg("me", NOON - H), msg("character", NOON)]);
    const plan = planInitiative(d, P, KST);
    expect(plan?.roomId).toBe(R);
    const gap = (plan?.at ?? 0) - NOON;
    expect(gap).toBeGreaterThanOrEqual(INITIATIVE_GAP_MS.normal * 0.8);
    expect(gap).toBeLessThanOrEqual(INITIATIVE_GAP_MS.normal * 1.2);
    // 같은 데이터면 늘 같은 시각
    expect(planInitiative(d, P, KST)?.at).toBe(plan?.at);
  });

  it("끔이거나 대화가 없으면 보내지 않는다", () => {
    expect(planInitiative(data([msg("me", NOON)], { initiative: "off" }), P, KST)).toBeNull();
    expect(planInitiative(data([]), P, KST)).toBeNull();
  });

  it("방해 금지 시간에 걸리면 끝나는 시각으로 미룬다", () => {
    // 한국 시각 22시 마지막 메시지 → 보통(약 4시간) 뒤면 새벽 → 8시로
    const at22 = NOON + 10 * H;
    const plan = planInitiative(
      data([msg("character", at22)], { quietHours: { from: 1, to: 8 } }),
      P,
      KST,
    );
    expect(plan?.at).toBe(NOON + 20 * H);
  });

  it("답 없는 먼저 톡은 간격이 두 배씩 늘고, 쌓이면 멈춘다", () => {
    const one = data([msg("me", NOON - 5 * H), msg("character", NOON, { initiative: true })]);
    const plan = planInitiative(one, P, KST);
    expect(plan?.unanswered).toBe(1);
    expect((plan?.at ?? 0) - NOON).toBeGreaterThanOrEqual(INITIATIVE_GAP_MS.normal * 2 * 0.8);
    const many = data(
      Array.from({ length: MAX_UNANSWERED }, (_, i) =>
        msg("character", NOON + i, { initiative: true }),
      ),
    );
    expect(planInitiative(many, P, KST)).toBeNull();
    // 내가 답하면 다시 센다
    const answered = data([...many.messages, msg("me", NOON + 10)]);
    expect(planInitiative(answered, P, KST)?.unanswered).toBe(0);
  });
});

describe("readyNow · cueFor", () => {
  it("시각이 지나도 지금이 방해 금지 시간이면 기다린다", () => {
    const d = data([msg("character", NOON)], { quietHours: { from: 1, to: 8 } });
    const plan = planInitiative(d, P, KST);
    const pair = d.pairs[0] as Pair;
    if (!plan) throw new Error("계획이 없어요");
    expect(readyNow(plan, pair, plan.at - 1, KST)).toBe(false);
    expect(readyNow(plan, pair, plan.at, KST)).toBe(true);
    // 다음 날 새벽 3시 (한국)
    expect(readyNow(plan, pair, NOON + 15 * H, KST)).toBe(false);
  });

  it("잠깐 멈춤·답 없음·오래 비움을 나눈다", () => {
    const lull = data([msg("me", NOON - H), msg("character", NOON)]);
    const p1 = planInitiative(lull, P, KST);
    if (!p1) throw new Error();
    expect(cueFor(lull, p1, NOON + 4 * H)).toEqual({ kind: "lull", quietFor: 4 * H });
    const noReply = data([msg("me", NOON - H), msg("character", NOON, { initiative: true })]);
    const p2 = planInitiative(noReply, P, KST);
    if (!p2) throw new Error();
    expect(cueFor(noReply, p2, NOON + 8 * H).kind).toBe("noReply");
    expect(cueFor(noReply, p2, NOON + 30 * H).kind).toBe("away");
  });
});

describe("dayUsage", () => {
  it("오늘(한국 날짜) 먼저 톡만 센다. 지운 것도 센다(비용은 이미 썼다)", () => {
    const other = "r2" as RoomId;
    const d = data([
      msg("character", NOON, { initiative: true }),
      msg("character", NOON + H, { initiative: true, deleted: true }),
      msg("character", NOON + H),
      msg("character", NOON - 13 * H, { initiative: true }), // 어제 23시
      msg("character", NOON, { initiative: true, roomId: other }),
    ]);
    expect(dayUsage(d, P, NOON + 2 * H, KST)).toEqual({ pairToday: 2, accountToday: 3 });
  });
});

describe("formatGap", () => {
  it("분·시간·일", () => {
    expect(formatGap(40 * 60_000)).toBe("40분");
    expect(formatGap(3 * H)).toBe("3시간");
    expect(formatGap(50 * H)).toBe("2일");
  });
});

describe("parseFirstTalkSettings · nextWakeAt (② 서버)", () => {
  it("모양이 맞는 설정만 받는다", () => {
    const ok = { provider: "gemini", model: "gemini-4-neon", depth: "off", offsetMin: 540 };
    expect(parseFirstTalkSettings(ok)).toEqual({ ...ok, limits: DEFAULT_LIMIT_CHOICE });
    expect(parseFirstTalkSettings({ ...ok, provider: "x" })).toBeNull();
    expect(parseFirstTalkSettings({ ...ok, model: "a b/../c" })).toBeNull();
    expect(parseFirstTalkSettings({ ...ok, offsetMin: 9999 })).toBeNull();
    expect(parseFirstTalkSettings(null)).toBeNull();
  });

  it("가장 이른 페어 시각, 한도를 다 썼으면 다음 날", () => {
    const d = data([msg("character", NOON)]);
    const plan = planInitiative(d, P, KST);
    expect(nextWakeAt(d, KST, NOON, DEFAULT_LIMITS)).toBe(plan?.at);
    expect(nextWakeAt(data([]), KST, NOON, DEFAULT_LIMITS)).toBeNull();
    const full = { perPairPerDay: 1, perAccountPerDay: null };
    const used = data([
      msg("me", NOON - 6 * H),
      msg("character", NOON - 5 * H, { initiative: true }),
    ]);
    // 한국 기준 다음 날 0시
    expect(nextWakeAt(used, KST, NOON, full)).toBe(NOON + 12 * H);
  });
});

describe("capReached · usedToday (I-08)", () => {
  it("전체 한도가 먼저, 그다음 페어 한도", () => {
    const d = data([
      msg("character", NOON, { initiative: true }),
      msg("character", NOON + 1, { initiative: true }),
    ]);
    expect(usedToday(d, NOON + H, KST)).toBe(2);
    expect(capReached(d, [P], NOON + H, KST, { perPairPerDay: 2, perAccountPerDay: 2 })).toEqual({
      kind: "total",
      total: 2,
    });
    expect(capReached(d, [P], NOON + H, KST, { perPairPerDay: 2, perAccountPerDay: null })).toEqual(
      {
        kind: "pair",
        pairId: P,
        perPair: 2,
      },
    );
    expect(capReached(d, [P], NOON + H, KST, DEFAULT_LIMITS)).toBeNull();
  });
});
