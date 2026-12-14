import { describe, expect, it } from "vitest";
import {
  deviceCookie,
  isSameOrigin,
  randomDigits,
  randomToken,
  readCookie,
  sameSecret,
} from "./index";

describe("security", () => {
  it("토큰은 매번 다르고 URL에 넣어도 되는 글자만", () => {
    const a = randomToken();
    expect(a).not.toBe(randomToken());
    expect(a).toMatch(/^[A-Za-z0-9_-]{40,}$/);
  });
  it("숫자는 정해진 자리수", () => {
    expect(randomDigits(6)).toMatch(/^\d{6}$/);
  });
  it("비밀 비교", async () => {
    expect(await sameSecret("maru-0412", "maru-0412")).toBe(true);
    expect(await sameSecret("maru-0412", "maru-0421")).toBe(false);
    expect(await sameSecret("a", "")).toBe(false);
  });
  it("쿠키를 읽고, 기기 쿠키는 화면이 못 읽게 만든다", () => {
    const req = new Request("https://x.dev/", { headers: { Cookie: "a=1; cp_device=abc%2Fd" } });
    expect(readCookie(req, "cp_device")).toBe("abc/d");
    expect(readCookie(req, "none")).toBeNull();
    expect(deviceCookie("t")).toContain("HttpOnly");
    expect(deviceCookie("t")).toContain("SameSite=Strict");
  });
  it("바꾸는 요청은 같은 주소에서 온 것만", () => {
    const post = (origin?: string) =>
      new Request("https://x.dev/api/a", {
        method: "POST",
        headers: origin ? { Origin: origin } : {},
      });
    expect(isSameOrigin(post("https://x.dev"))).toBe(true);
    expect(isSameOrigin(post("https://evil.dev"))).toBe(false);
    expect(isSameOrigin(post())).toBe(false);
    expect(isSameOrigin(new Request("https://x.dev/api/a"))).toBe(true);
  });
});
