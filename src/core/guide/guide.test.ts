import { describe, expect, it } from "vitest";
import {
  barTones,
  canGoNext,
  doneSteps,
  FRESH_GUIDE,
  type GuideFacts,
  goBackStep,
  goNext,
  parseGuide,
  pillStep,
  redoCharacter,
  reopenGuide,
  skipStep,
  startGuide,
  tookPair,
} from "./index";

const facts = (f: Partial<GuideFacts> = {}): GuideFacts => ({
  keySet: false,
  pairAlive: false,
  pushOk: false,
  homeOk: false,
  ...f,
});

describe("길잡이 넘기기", () => {
  it("처음 열면 1단계부터", () => {
    const s = startGuide();
    expect(s.status).toBe("open");
    expect(s.step).toBe(1);
  });

  it("①·②는 끝나야 다음이 켜지고, ③·④는 늘 켜진다", () => {
    const d = doneSteps(startGuide(), facts());
    expect(canGoNext(1, d)).toBe(false);
    expect(canGoNext(2, d)).toBe(false);
    expect(canGoNext(3, d)).toBe(true);
    expect(canGoNext(4, d)).toBe(true);
    expect(canGoNext(1, doneSteps(startGuide(), facts({ keySet: true })))).toBe(true);
  });

  it("건너뛰면 막대에 회색, 다시 해서 다음을 누르면 건너뜀이 지워진다", () => {
    let s = skipStep(startGuide());
    expect(s.step).toBe(2);
    expect(s.skipped).toEqual([1]);
    expect(barTones(s)).toEqual(["skipped", "accent", "track", "track", "track"]);
    s = goNext(goBackStep(s));
    expect(s.skipped).toEqual([]);
  });

  it("③에서 다음을 누르면 먼저 톡을 정한 것으로 본다", () => {
    const s = goNext({ ...startGuide(), step: 3 });
    expect(s.talkSet).toBe(true);
    expect(s.step).toBe(4);
  });

  it("1·5단계에서는 뒤로 가지 않는다", () => {
    expect(goBackStep(startGuide()).step).toBe(1);
    expect(goBackStep({ ...startGuide(), step: 5 }).step).toBe(5);
  });

  it("④는 알림과 홈 화면 둘 다 되어야 끝난 것 (아이폰은 추가했어요로)", () => {
    const s = startGuide();
    expect(doneSteps(s, facts({ pushOk: true }))[4]).toBe(false);
    expect(doneSteps({ ...s, homeSaid: true }, facts({ pushOk: true }))[4]).toBe(true);
    expect(doneSteps(s, facts({ pushOk: true, homeOk: true }))[4]).toBe(true);
  });

  it("②는 페어가 있는지(바깥 값)로 본다", () => {
    const s = { ...startGuide(), pair: { pairId: "p1", how: "file" as const, storyLines: 3 } };
    expect(doneSteps(s, facts({ pairAlive: true }))[2]).toBe(true);
    expect(doneSteps(s, facts({ pairAlive: false }))[2]).toBe(false);
    // 길잡이 밖에서 만든 페어만 있어도 끝난 것
    expect(doneSteps(startGuide(), facts({ pairAlive: true }))[2]).toBe(true);
  });

  it("② 다시 하기는 만든 페어를 잊고, 새로 만들면 풀린다", () => {
    const made = tookPair(startGuide(), { pairId: "p1", how: "manual", storyLines: 0 });
    const redo = redoCharacter(made);
    expect(redo.pair).toBeNull();
    expect(redo.redoChar).toBe(true);
    expect(tookPair(redo, { pairId: "p2", how: "file", storyLines: 2 }).redoChar).toBe(false);
  });
});

describe("닫기·다시 열기", () => {
  it("나중에로 닫으면 알약에 보던 단계가 나온다", () => {
    const s = { ...startGuide(), step: 3 as const, status: "closed" as const };
    expect(pillStep(s)).toBe(3);
    expect(pillStep({ ...s, status: "dismissed" })).toBeNull();
    expect(reopenGuide(s, doneSteps(s, facts())).step).toBe(3);
  });

  it("끝낸 뒤 다시 열면 아직 안 한 첫 단계부터, 다 했으면 준비 끝", () => {
    const s = { ...startGuide(), step: 5 as const, status: "finished" as const, talkSet: true };
    expect(reopenGuide(s, doneSteps(s, facts({ keySet: true }))).step).toBe(2);
    const all = doneSteps(
      { ...s, pair: { pairId: "p", how: "manual", storyLines: 0 } },
      facts({ keySet: true, pairAlive: true, pushOk: true, homeOk: true }),
    );
    expect(reopenGuide(s, all).step).toBe(5);
  });
});

describe("저장 값 읽기", () => {
  it("망가진 값은 처음 값", () => {
    expect(parseGuide(null)).toEqual(FRESH_GUIDE);
    expect(parseGuide("x")).toEqual(FRESH_GUIDE);
  });

  it("이상한 칸은 걸러 낸다", () => {
    const s = parseGuide({ status: "open", step: 9, skipped: [1, 5, 1, "a"], pair: { pairId: 3 } });
    expect(s.status).toBe("open");
    expect(s.step).toBe(1);
    expect(s.skipped).toEqual([1]);
    expect(s.pair).toBeNull();
  });
});
