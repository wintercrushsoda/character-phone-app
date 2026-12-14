/** 기기 종류: 폰(태블릿 포함)인지 컴퓨터인지. 기기 목록 아이콘에 쓴다. */
export type DeviceKind = "phone" | "pc";

export interface DeviceLabel {
  /** 화면에 보여 줄 이름 (예: "iPhone · Safari") */
  name: string;
  kind: DeviceKind;
}

/**
 * 브라우저가 보내는 기기 설명(User-Agent)에서 "어떤 기기 · 어떤 브라우저"를 뽑는다.
 * 정확한 모델명은 브라우저가 알려 주지 않는 경우가 많아, 운영체제와 브라우저만 쓴다.
 */
export function describeDevice(userAgent: string): DeviceLabel {
  const ua = userAgent || "";
  const os = /iPhone|iPod/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Macintosh|Mac OS X/.test(ua)
            ? "Mac"
            : /CrOS/.test(ua)
              ? "Chromebook"
              : /Linux/.test(ua)
                ? "Linux"
                : "";
  // 순서가 중요하다: 삼성 인터넷·Edge·Firefox도 이름에 Chrome/Safari를 같이 적는다
  const browser = /SamsungBrowser/.test(ua)
    ? "삼성 인터넷"
    : /Edg\//.test(ua)
      ? "Edge"
      : /Firefox|FxiOS/.test(ua)
        ? "Firefox"
        : /Chrome|CriOS/.test(ua)
          ? "Chrome"
          : /Safari/.test(ua)
            ? "Safari"
            : "";
  const kind: DeviceKind = /iPhone|iPod|iPad|Android|Mobile/.test(ua) ? "phone" : "pc";
  const name = [os, browser].filter(Boolean).join(" · ") || "알 수 없는 기기";
  return { name, kind };
}
