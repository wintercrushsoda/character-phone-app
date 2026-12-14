import type { Phone } from "@core/types";
import { describe, expect, it } from "vitest";
import {
  chatChoice,
  chatColorsOf,
  chatPhotoOf,
  chatThemeOf,
  chatVars,
  DEFAULT_MINE,
  imageCandidates,
  isLight,
  phoneThemeOf,
  readKthemeCss,
  themeChoice,
  themeVars,
  toHex,
} from "./index";

const phone = {} as Phone;

describe("폰 테마 (M1)", () => {
  it("값이 없거나 모르는 값이면 기본", () => {
    expect(phoneThemeOf(phone)).toEqual({
      accent: "auto",
      glass: "mid",
      clock: "bold",
      shape: "square",
      fill: "glass",
    });
    expect(phoneThemeOf({ theme: { glass: "zzz", accent: "nope" } }).glass).toBe("mid");
  });
  it("자동이면 포인트 색을 덮어쓰지 않고, 고르면 그 soft 색", () => {
    expect(themeVars(phoneThemeOf(phone))["--p-soft"]).toBeUndefined();
    const t = phoneThemeOf({
      theme: { accent: "sea", glass: "deep", clock: "thin", shape: "circle" },
    });
    const v = themeVars(t);
    expect(v["--p-soft"]).toBe("#C9D6F0");
    expect(v["--glass-a"]).toBe("0.32");
    expect(v["--clock-weight"]).toBe("200");
    expect(v["--icon-radius"]).toBe("50%");
  });
  it("기본과 다른 것만 저장", () => {
    expect(themeChoice(phoneThemeOf(phone))).toBeUndefined();
    expect(themeChoice({ ...phoneThemeOf(phone), fill: "accent" })).toEqual({ fill: "accent" });
  });
});

describe("채팅방 테마 (M2)", () => {
  it("기본은 폰 색 (덮어쓸 변수 없음)", () => {
    const v = chatThemeOf(phone);
    expect(v.pick).toBe("base");
    expect(chatColorsOf(v)).toBeNull();
    expect(chatVars(null)).toEqual({});
    expect(chatChoice(v)).toBeUndefined();
  });
  it("글자 색은 바탕 밝기로", () => {
    expect(isLight("#F3EEE6")).toBe(true);
    expect(isLight("#22355A")).toBe(false);
    expect(isLight("rgba(255,255,255,0.2)", "#F3EEE6")).toBe(true);
    const cream = chatColorsOf(chatThemeOf({ chatTheme: { pick: "cream" } }));
    const v = chatVars(cream);
    expect(v["--chat-me-ink"]).toBe("#FFF6F9");
    expect(v["--chat-other-ink"]).toBe("#16161B");
    expect(v["--chat-radius"]).toBe("18px");
  });
  it("지워진 불러온 테마를 고른 채면 기본으로, 둥글기는 6~24", () => {
    const v = chatThemeOf({ chatTheme: { pick: "k1", mine: { ...DEFAULT_MINE, radius: 99 } } });
    expect(v.pick).toBe("base");
    expect(v.mine.radius).toBe(24);
  });
});

describe("채팅방 배경 사진 (M4)", () => {
  it("저장된 값 다듬기: 번호 없는 사진은 없음, 어둡게 0~70", () => {
    expect(chatPhotoOf(undefined)).toBeNull();
    expect(chatPhotoOf({ from: "photo" })).toBeNull();
    expect(chatPhotoOf({ from: "wall", dim: 99 })).toEqual({
      from: "wall",
      id: null,
      dim: 70,
      blur: 0,
    });
    expect(chatPhotoOf({ from: "photo", id: "p1" })).toEqual({
      from: "photo",
      id: "p1",
      dim: 30,
      blur: 0,
    });
  });
  it("사진만 바꿔도 저장된다", () => {
    const v = {
      ...chatThemeOf(phone),
      photo: { from: "photo" as const, id: "p1", dim: 40, blur: 10 },
    };
    expect(chatChoice(v)).toEqual({
      pick: "base",
      photo: { from: "photo", id: "p1", dim: 40, blur: 10 },
    });
    expect(chatThemeOf({ chatTheme: chatChoice(v) }).photo).toEqual(v.photo);
  });
  it("사진 위에서는 밝은 테마여도 어두운 바탕으로 본다", () => {
    const cream = chatColorsOf(chatThemeOf({ chatTheme: { pick: "cream" } }));
    const v = chatVars(cream, true);
    expect(v["--chat-ink"]).toBe("#FFF6F9");
    expect(v["--chat-chip"]).toBe("rgba(0,0,0,0.28)");
    expect(chatVars(null, true)["--chat-chip"]).toBe("rgba(0,0,0,0.28)");
  });
});

describe("테마 파일 (.ktheme)", () => {
  const css = `
  /* 주석 */
  ManifestStyle { -kakaotalk-theme-name: '봄날'; }
  BackgroundStyle-ChatRoom {
    background-color: #FBE3E8;
    -ios-background-image: 'chatroomBgImage.png';
  }
  MessageCellStyle-Send { -ios-background-image: 'chatroomBubbleSend01.png' 20px 20px; -ios-text-color: #000; }
  MessageCellStyle-Receive { -ios-background-image: 'chatroomBubbleReceive01.png' 20px 20px; }
  `;
  it("이름 · 바탕 색 · 말풍선 그림을 찾는다", () => {
    expect(readKthemeCss(css)).toMatchObject({
      name: "봄날",
      bg: "#FBE3E8",
      bgImage: "chatroomBgImage.png",
      meImage: "chatroomBubbleSend01.png",
      otherImage: "chatroomBubbleReceive01.png",
      meInk: "#000",
    });
    expect(readKthemeCss("").name).toBeNull();
  });
  it("말풍선 그림의 늘어나는 자리 · 글자 자리 · 이어지는 말풍선 · 기본 프로필을 읽는다", () => {
    const k = readKthemeCss(`
      MessageCellStyle-Send {
        -ios-background-image: 'send01.png' 14px 13px;
        -ios-group-background-image: 'send02.png' 14px 9px;
        -ios-title-edgeinsets: 12px 14px 10px 59px; /* 위, 좌, 아래, 우 */
        -ios-text-color: #2A2C32;
      }
      MessageCellStyle-Receive { -ios-background-image: 'recv01.png'; }
      InputBarStyle-Chat { background-color: #FFFFFF; }
      DefaultProfileStyle { -ios-profile-images: 'profileImg01.png'; }
    `);
    expect(k.me).toEqual({ file: "send01.png", capX: 14, capY: 13 });
    expect(k.meGroup).toEqual({ file: "send02.png", capX: 14, capY: 9 });
    expect(k.meInsets).toEqual([12, 14, 10, 59]);
    expect(k.meGroupInsets).toEqual([12, 14, 10, 59]);
    expect(k.other).toEqual({ file: "recv01.png", capX: -1, capY: -1 });
    expect(k.otherGroup).toEqual(k.other);
    expect(k.meInk).toBe("#2A2C32");
    expect(k.inputBg).toBe("#FFFFFF");
    expect(k.profileImage).toBe("profileImg01.png");
  });
  it("그림은 Images 폴더의 고해상도부터 찾는다", () => {
    expect(imageCandidates("a.png").slice(0, 2)).toEqual(["Images/a@3x.png", "a@3x.png"]);
    expect(toHex(255, 0, 16.4)).toBe("#FF0010");
  });
});
