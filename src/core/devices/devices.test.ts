import { describe, expect, it } from "vitest";
import { describeDevice, formatJoinCode, joinUrl, normalizeJoinCode } from "./index";

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1",
  galaxy:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36",
  samsung:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/150.0.0.0 Mobile Safari/537.36",
  windows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15",
};

describe("describeDevice", () => {
  it("운영체제 · 브라우저로 이름을 짓는다", () => {
    expect(describeDevice(UA.iphone)).toEqual({ name: "iPhone · Safari", kind: "phone" });
    expect(describeDevice(UA.galaxy)).toEqual({ name: "Android · Chrome", kind: "phone" });
    expect(describeDevice(UA.windows)).toEqual({ name: "Windows · Chrome", kind: "pc" });
    expect(describeDevice(UA.mac)).toEqual({ name: "Mac · Safari", kind: "pc" });
  });
  it("Chrome을 같이 적는 브라우저를 먼저 알아본다", () => {
    expect(describeDevice(UA.samsung).name).toBe("Android · 삼성 인터넷");
    expect(describeDevice(UA.edge).name).toBe("Windows · Edge");
  });
  it("모르면 '알 수 없는 기기'", () => {
    expect(describeDevice("")).toEqual({ name: "알 수 없는 기기", kind: "pc" });
  });
});

describe("연결 숫자", () => {
  it("숫자만 6자리면 받는다", () => {
    expect(normalizeJoinCode("482 913")).toBe("482913");
    expect(normalizeJoinCode("48291")).toBeNull();
    expect(normalizeJoinCode("4829130")).toBeNull();
  });
  it("셋씩 끊어 보여 주고, QR 주소는 # 뒤에 숫자를 둔다", () => {
    expect(formatJoinCode("482913")).toBe("482 913");
    expect(joinUrl("https://a.workers.dev", "482913")).toBe("https://a.workers.dev/join/#482913");
  });
});
