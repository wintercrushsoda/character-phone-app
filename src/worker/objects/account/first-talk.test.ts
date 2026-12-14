import { AiError } from "@core/ai";
import { DEFAULT_LIMIT_CHOICE } from "@core/budget";
import { keyOf, type RecordChange, type RecordMap } from "@core/sync";
import type { Message, Pair, UsageDay } from "@core/types";
import { describe, expect, it } from "vitest";
import { type FirstTalkDeps, runFirstTalk } from "./first-talk";

const H = 3_600_000;
/** 2026-12-14 12:00 (한국) */
const NOON = Date.UTC(2026, 11, 14, 3, 0);

const pair = (id: string): Pair =>
  ({
    id,
    characterId: "c1",
    personaId: "me1",
    relationship: "",
    memory: "",
    greeting: "",
    initiative: "normal",
    quietHours: null,
    startedAt: 0,
    updatedAt: 0,
  }) as unknown as Pair;

function setup(lastAt: number) {
  const records: RecordMap = new Map<string, unknown>([
    [keyOf.item("characters", "c1"), { id: "c1", name: "서하", profile: "", speechExamples: "" }],
    [keyOf.item("personas", "me1"), { id: "me1", name: "나", profile: "" }],
    [keyOf.item("pairs", "p1"), pair("p1")],
    [keyOf.item("phones", "ph1"), { id: "ph1", pairIds: ["p1"] }],
    [keyOf.room("p1", "r1"), { id: "r1", pairId: "p1", title: "", updatedAt: 0 }],
    [
      keyOf.message("p1", "m1"),
      {
        id: "m1",
        roomId: "r1",
        sender: "me",
        text: "잘 자",
        photoIds: [],
        sentAt: lastAt,
        unread: false,
        deleted: false,
      },
    ],
  ]);
  const puts: RecordChange[][] = [];
  let clock = NOON;
  let n = 0;
  const asked: string[] = [];
  const pushed: unknown[] = [];
  const deps: FirstTalkDeps = {
    settings: {
      provider: "claude",
      model: "claude-opus-5-5",
      depth: "normal",
      offsetMin: 540,
      limits: DEFAULT_LIMIT_CHOICE,
    },
    records: () => records,
    put: (changes) => {
      puts.push(changes);
      for (const c of changes) records.set(c.key, c.value);
    },
    openKey: async () => "sk-test",
    ask: async (_p, _k, _m, _d, prompt) => {
      asked.push(prompt.turns.at(-1)?.text ?? "");
      return "뭐 해?\n\n심심하다";
    },
    now: () => clock,
    newId: () => `n${n++}`,
    notify: async (m) => {
      pushed.push(m);
    },
  };
  return { deps, puts, asked, pushed, records, setNow: (t: number) => (clock = t) };
}

describe("runFirstTalk (② 서버 먼저 톡)", () => {
  it("때가 된 페어에 안 읽은 먼저 톡을 넣고, 다음 시각을 돌려준다", async () => {
    const { deps, puts, asked, pushed, records } = setup(NOON - 5 * H);
    const next = await runFirstTalk(deps);
    expect(asked[0]).toContain("먼저 메시지를 보낼 차례");
    const added = (puts[0] ?? []).filter((c) => c.key.startsWith("message:"));
    expect(added.map((c) => (c.value as Message).text)).toEqual(["뭐 해?", "심심하다"]);
    expect(added.map((c) => (c.value as Message).initiative)).toEqual([true, undefined]);
    expect(added.map((c) => (c.value as Message).unread)).toEqual([true, true]);
    // 대화방 시각도 같이 바뀐다
    expect(puts[0]?.some((c) => c.key === keyOf.room("p1", "r1"))).toBe(true);
    // 답이 없으니 다음은 약 두 배(8시간 ±20%) 뒤
    expect((next ?? 0) - NOON).toBeGreaterThan(6 * H);
    expect(records.size).toBe(8);
    // 푸시 알림: 캐릭터 이름 · 첫 말풍선 · 누르면 그 폰의 대화방
    expect(pushed).toEqual([
      { title: "서하", body: "뭐 해? (+1)", tag: "room:r1", url: "/p/ph1/?chat=p1" },
    ]);
  });

  it("아직 때가 아니면 보내지 않고 그 시각을 돌려준다", async () => {
    const { deps, puts } = setup(NOON - H);
    const next = await runFirstTalk(deps);
    expect(puts).toHaveLength(0);
    expect(next).toBeGreaterThan(NOON);
  });

  it("설정이나 키가 없으면 쉰다", async () => {
    const a = setup(NOON - 5 * H);
    expect(await runFirstTalk({ ...a.deps, settings: null })).toBeNull();
    expect(await runFirstTalk({ ...a.deps, openKey: async () => null })).toBeNull();
    expect(a.puts).toHaveLength(0);
  });

  it("AI 오류면 30분 뒤 다시", async () => {
    const { deps, puts } = setup(NOON - 5 * H);
    const next = await runFirstTalk({
      ...deps,
      ask: async () => {
        throw new AiError("busy");
      },
    });
    expect(puts).toHaveLength(0);
    expect(next).toBe(NOON + 30 * 60_000);
  });

  it("받는 동안 내가 말했으면 버린다", async () => {
    const { deps, puts, records } = setup(NOON - 5 * H);
    await runFirstTalk({
      ...deps,
      ask: async () => {
        records.set(keyOf.message("p1", "m2"), {
          id: "m2",
          roomId: "r1",
          sender: "me",
          text: "나 왔어",
          photoIds: [],
          sentAt: NOON - 1,
          unread: false,
          deleted: false,
        });
        return "뭐 해?";
      },
    });
    expect(puts).toHaveLength(0);
  });

  it("실제 사용량을 그날 그 페어 묶음에 남기고, 생각은 가장 짧게 한다", async () => {
    const { deps, records } = setup(NOON - 5 * H);
    let depth = "";
    await runFirstTalk({
      ...deps,
      ask: async (_p, _k, _m, d, _prompt, onUsage) => {
        depth = d;
        onUsage?.("claude-opus-5-5", {
          input: 1000,
          cacheWrite: 0,
          cacheWrite1h: 0,
          cacheRead: 0,
          output: 100,
        });
        return "뭐 해?";
      },
    });
    expect(depth).toBe("off");
    const day = records.get("usage:20261214:p1") as UsageDay;
    expect(day.rows[0]).toMatchObject({ kind: "firstTalk", calls: 1, input: 1000, output: 100 });
    expect(day.rows[0]?.dollars).toBeCloseTo(0.006);
  });

  it("비용 한도를 멈추기로 정했고 다 썼으면 보내지 않는다", async () => {
    const { deps, puts, records } = setup(NOON - 5 * H);
    records.set(keyOf.spendLimit(), {
      on: true,
      period: "day",
      unit: "usd",
      dollars: 1,
      tokens: 0,
      atLimit: "stop",
      updatedAt: 0,
    });
    records.set("usage:20261214:p1", {
      day: "2026-12-14",
      pairId: "p1",
      updatedAt: 0,
      rows: [
        {
          kind: "reply",
          provider: "claude",
          model: "claude-opus-5-5",
          calls: 1,
          dollars: 1.5,
          unpriced: 0,
          input: 0,
          cacheWrite: 0,
          cacheWrite1h: 0,
          cacheRead: 0,
          output: 0,
        },
      ],
    });
    const next = await runFirstTalk(deps);
    expect(puts).toHaveLength(0);
    expect(next).toBe(NOON + 30 * 60_000);
  });
});
