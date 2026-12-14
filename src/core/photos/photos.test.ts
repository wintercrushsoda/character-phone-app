import { describe, expect, it } from "vitest";
import { fitInside, PHOTO_MAX_SIDE, photoKey } from "./size";

describe("사진 크기", () => {
  it("긴 쪽을 맞추고 비율은 지킨다", () => {
    expect(fitInside({ width: 4032, height: 3024 }, PHOTO_MAX_SIDE)).toEqual({
      width: 2560,
      height: 1920,
    });
    expect(fitInside({ width: 1080, height: 1920 }, 320)).toEqual({ width: 180, height: 320 });
  });
  it("작은 사진은 키우지 않는다", () => {
    expect(fitInside({ width: 800, height: 600 }, PHOTO_MAX_SIDE)).toEqual({
      width: 800,
      height: 600,
    });
  });
  it("저장 칸 이름 앞에 주인이 붙는다", () => {
    expect(photoKey({ kind: "common" }, "a")).toBe("common:photo:a");
    expect(photoKey({ kind: "phone", phoneId: "p" }, "a")).toBe("phone:p:photo:a");
    expect(photoKey({ kind: "pair", pairId: "q" }, "a")).toBe("pair:q:photo:a");
  });
});

import { groupByMonth, parsePhotoRef, photoRef } from "./album";
import { CENTER, clampCrop, cropSource } from "./crop";

describe("사진첩 달 묶음", () => {
  const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
  const p = (id: string, addedAt: number) => ({ id, phoneId: "ph", addedAt, width: 1, height: 1 });
  it("최근 달부터, 올해가 아니면 연도를 붙인다", () => {
    const groups = groupByMonth(
      [
        p("a", at(2026, 11, 3)),
        p("b", at(2026, 12, 10)),
        p("c", at(2025, 12, 1)),
        p("d", at(2026, 12, 11)),
      ],
      at(2026, 12, 13),
    );
    expect(groups.map((g) => g.label)).toEqual(["12월", "11월", "2025년 12월"]);
    expect(groups[0]?.items.map((x) => x.id)).toEqual(["d", "b"]);
  });
});

describe("메시지 사진 번호", () => {
  it("폰ID:사진ID로 적고 다시 나눈다", () => {
    expect(parsePhotoRef(photoRef("ph1", "abc"))).toEqual({ phoneId: "ph1", id: "abc" });
    expect(parsePhotoRef("abc")).toBeNull();
  });
});

describe("프로필 사진 맞추기", () => {
  const tall = { width: 300, height: 600 };
  it("확대 1이면 짧은 쪽은 못 옮기고 긴 쪽만 옮긴다", () => {
    expect(clampCrop(tall, { x: 0.3, y: 0.9, zoom: 1 })).toEqual({ x: 0, y: 0.5, zoom: 1 });
  });
  it("확대는 100~300%", () => {
    expect(clampCrop(tall, { x: 0, y: 0, zoom: 5 }).zoom).toBe(3);
    expect(clampCrop(tall, { x: 0, y: 0, zoom: 0.5 }).zoom).toBe(1);
  });
  it("가운데 그대로면 가운데 정사각형을 자른다", () => {
    expect(cropSource(tall, CENTER)).toEqual({ sx: 0, sy: 150, side: 300 });
    // 두 배로 키우고 맨 위로 옮기면 위쪽 가운데 150칸
    expect(cropSource(tall, { x: 0, y: 1.5, zoom: 2 })).toEqual({ sx: 75, sy: 0, side: 150 });
  });
});
