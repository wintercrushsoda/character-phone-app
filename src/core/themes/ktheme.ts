/**
 * 카카오톡 테마 파일(.ktheme) 읽기 (T-04). 파일은 압축(zip) 안에 KakaoTalkTheme.css와 Images 폴더가 든 것.
 * 여기서는 CSS 글만 읽어서 대화방 바탕 색과 말풍선 그림 파일 이름을 찾는다.
 * 말풍선 색은 CSS가 아니라 그림에 들어 있어서, 그림 가운데 색은 app 쪽이 캔버스로 읽는다.
 */

export interface KthemeCss {
  /** 테마 이름 (ManifestStyle). 없으면 null */
  name: string | null;
  /** 대화방 바탕 색 (BackgroundStyle-ChatRoom) */
  bg: string | null;
  /** 대화방 바탕 그림 파일 이름 */
  bgImage: string | null;
  /** 내 말풍선 그림 (MessageCellStyle-Send) */
  meImage: string | null;
  /** 상대 말풍선 그림 (MessageCellStyle-Receive) */
  otherImage: string | null;
}

/** "선택자 { 속성: 값; … }" 묶음을 읽는다. 주석은 뺀다 */
export function cssBlocks(css: string): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of text.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const props = new Map<string, string>();
    for (const line of (m[2] ?? "").split(";")) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      props.set(line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim());
    }
    for (const sel of (m[1] ?? "").split(",")) {
      const key = sel.trim();
      if (key) out.set(key, new Map([...(out.get(key) ?? []), ...props]));
    }
  }
  return out;
}

const unquote = (v: string | undefined) =>
  v?.match(/['"]([^'"]+)['"]/)?.[1] ?? v?.split(/\s/)[0] ?? null;
const color = (v: string | undefined) => (v && /^(#[0-9a-f]{3,8}|rgba?\()/i.test(v) ? v : null);

export function readKthemeCss(css: string): KthemeCss {
  const b = cssBlocks(css);
  const room = b.get("BackgroundStyle-ChatRoom");
  const send = b.get("MessageCellStyle-Send");
  const recv = b.get("MessageCellStyle-Receive");
  return {
    name: unquote(b.get("ManifestStyle")?.get("-kakaotalk-theme-name"))?.trim() || null,
    bg: color(room?.get("background-color")),
    bgImage: unquote(room?.get("-ios-background-image") ?? room?.get("background-image")),
    meImage: unquote(send?.get("-ios-background-image") ?? send?.get("background-image")),
    otherImage: unquote(recv?.get("-ios-background-image") ?? recv?.get("background-image")),
  };
}

/** 그림 파일 이름 → 압축 안에서 찾을 이름들 (Images 폴더, @3x·@2x 고해상도 먼저) */
export function imageCandidates(file: string): string[] {
  const base = file.replace(/^.*\//, "");
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot) : ".png";
  const names = [`${stem}@3x${ext}`, `${stem}@2x${ext}`, `${stem}${ext}`];
  return names.flatMap((n) => [`Images/${n}`, n]);
}

/** 색 세 개를 "#RRGGBB"로 */
export function toHex(r: number, g: number, b: number): string {
  const h = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}
