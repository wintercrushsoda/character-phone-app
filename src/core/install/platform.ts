/**
 * 어떤 기기·브라우저인지 (설치 안내를 고르는 데만 쓴다, S-02~S-04).
 * - android: 설치 버튼 (Chrome 등이 주는 설치 창)
 * - iphone: Safari 공유 → 홈 화면에 추가 그림 안내
 * - pc: 폰으로 옮기는 QR
 */
export type InstallPlatform = "android" | "iphone" | "pc";

export interface PlatformInfo {
  platform: InstallPlatform;
  /** 아이폰에서 Safari가 아닌 브라우저(카카오톡 안, Chrome 등)로 열었는지 */
  notSafari: boolean;
}

/** 아이폰·아이패드에서 Safari가 아닌 것들의 표시 */
const IOS_OTHER =
  /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|DuckDuckGo|GSA\/|KAKAOTALK|NAVER|Line\/|Instagram|FBAN|FBAV|DaumApps|Whale|SamsungBrowser|; wv\)/i;

/**
 * @param ua navigator.userAgent
 * @param touchMac 터치가 되는 맥 = 아이패드 (navigator.maxTouchPoints > 1)
 */
export function detectPlatform(ua: string, touchMac = false): PlatformInfo {
  const ios = /iPhone|iPad|iPod/.test(ua) || (touchMac && /Macintosh/.test(ua));
  if (ios) return { platform: "iphone", notSafari: IOS_OTHER.test(ua) || !/Safari\//.test(ua) };
  if (/Android/i.test(ua)) return { platform: "android", notSafari: false };
  return { platform: "pc", notSafari: false };
}
