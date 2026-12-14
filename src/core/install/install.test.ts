import { describe, expect, it } from "vitest";
import {
  buildManifest,
  cleanName,
  detectPlatform,
  firstLetter,
  iconSvg,
  manifestHref,
  targetFromQuery,
} from "./index";

const phone = { phoneId: "ph_ria", name: "리아의 폰", bg: "#3D7350", fg: "#C7E0CF" };

describe("설치 정보", () => {
  it("폰마다 id·시작 주소·범위가 그 폰 주소", () => {
    const m = buildManifest(phone);
    expect(m.id).toBe("/p/ph_ria/");
    expect(m.start_url).toBe("/p/ph_ria/");
    expect(m.scope).toBe("/p/ph_ria/");
    expect(m.name).toBe("리아의 폰");
  });

  it("폰 관리 앱은 / 전체, 이름은 내 폰", () => {
    const m = buildManifest(targetFromQuery(new Map<string, string>()));
    expect(m.scope).toBe("/");
    expect(m.name).toBe("내 폰");
  });

  it("주소로 보냈다가 다시 읽으면 같은 값", () => {
    const href = manifestHref(phone);
    const q = new Map(
      (href.split("?")[1] ?? "").split("&").map((kv) => {
        const [k = "", v = ""] = kv.split("=");
        return [k, decodeURIComponent(v)] as const;
      }),
    );
    expect(targetFromQuery(q)).toEqual(phone);
  });

  it("이상한 값은 걸러 낸다", () => {
    const t = targetFromQuery(
      new Map(Object.entries({ phone: "../x", name: "a\nb", bg: "red", fg: "#12345G" })),
    );
    expect(t.phoneId).toBeNull();
    expect(t.name).toBe("ab");
    expect(t.bg).toBe("#2A2730");
    expect(cleanName("   ", "기본")).toBe("기본");
  });

  it("첫 글자, 그림에 넣는 글자는 이스케이프", () => {
    expect(firstLetter("리아의 폰")).toBe("리");
    expect(firstLetter("👩‍❤️‍👨 폰")).toBe("👩‍❤️‍👨");
    const svg = iconSvg("#000000", "#FFFFFF", "<");
    expect(svg).not.toContain("><<");
    expect(svg).toContain("&#60;");
  });
});

describe("기기 종류", () => {
  it("아이폰 Safari / 카카오톡 / Chrome", () => {
    const safari =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
    expect(detectPlatform(safari)).toEqual({ platform: "iphone", notSafari: false });
    expect(detectPlatform(`${safari} KAKAOTALK 10.0`).notSafari).toBe(true);
    expect(
      detectPlatform(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1",
      ).notSafari,
    ).toBe(true);
  });

  it("안드로이드, PC, 아이패드(터치 맥)", () => {
    expect(detectPlatform("Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile").platform).toBe(
      "android",
    );
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15";
    expect(detectPlatform(mac).platform).toBe("pc");
    expect(detectPlatform(mac, true).platform).toBe("iphone");
  });
});
