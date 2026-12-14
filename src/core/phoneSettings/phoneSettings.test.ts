import type { Phone } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  appIconsOf,
  autoLockLabel,
  entryMode,
  idleLockMs,
  settingsOf,
  withoutIconPhoto,
} from "./phoneSettings";

const phone = { id: "p", name: "서하", carrier: "서하 텔레콤" } as Phone;

describe("폰 설정", () => {
  it("값이 없는 예전 폰은 5분 · 배너 켜짐 · 알림음 켜짐", () => {
    expect(settingsOf(phone)).toEqual({ autoLock: 5, banner: true, sound: true });
  });
  it("고른 값을 그대로 쓰고, 목록에 없는 시간은 5분으로", () => {
    expect(settingsOf({ ...phone, autoLock: 0, banner: false, sound: false })).toEqual({
      autoLock: 0,
      banner: false,
      sound: false,
    });
    expect(settingsOf({ ...phone, autoLock: 7 }).autoLock).toBe(5);
  });
  it("안 함이면 시간을 재지 않는다", () => {
    expect(idleLockMs(0)).toBeNull();
    expect(idleLockMs(10)).toBe(600_000);
    expect(autoLockLabel(0)).toBe("안 함");
    expect(autoLockLabel(30)).toBe("30분");
  });
});

describe("앱 아이콘 (L2)", () => {
  it("바꾼 앱만 남기고 빈 값·모르는 앱은 뺀다", () => {
    expect(appIconsOf(phone)).toEqual({});
    expect(appIconsOf({ ...phone, appIcons: { memo: "a", clock: "", zzz: "b" } })).toEqual({
      memo: "a",
    });
  });
  it("사진을 지우면 그 사진을 쓰던 아이콘만 기본으로", () => {
    const p = { ...phone, appIcons: { memo: "a", clock: "a", photos: "b" } };
    expect(withoutIconPhoto(p, "a")).toEqual({ photos: "b" });
    expect(withoutIconPhoto(p, "c")).toBeNull();
    expect(withoutIconPhoto(phone, "a")).toBeNull();
  });
});

describe("폰에 들어올 때 처음 화면 (entryMode)", () => {
  const min = 60_000;
  it("그냥 들어오면 잠금화면", () => {
    expect(entryMode(null, 0, 5 * min, false)).toBe("lock");
  });
  it("폰 밖 메뉴에서 앱을 열면 잠금화면을 건너뛰고, 암호가 있으면 암호부터", () => {
    expect(entryMode({ how: "enter", at: 0 }, 0, 5 * min, false)).toBe("home");
    expect(entryMode({ how: "enter", at: 0 }, 0, 5 * min, true)).toBe("pad");
  });
  it("폰 밖 화면에 다녀오면 자동 잠금 시간 안에는 잠금 없이, 넘기면 잠금화면", () => {
    expect(entryMode({ how: "resume", at: 0 }, 4 * min, 5 * min, true)).toBe("home");
    expect(entryMode({ how: "resume", at: 0 }, 6 * min, 5 * min, false)).toBe("lock");
    expect(entryMode({ how: "resume", at: 0 }, 60 * min, null, true)).toBe("home");
  });
});
