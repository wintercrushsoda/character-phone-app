/**
 * 카카오톡 테마 파일(.ktheme, 아이폰용) 읽기 (T-04). 파일은 압축(zip) 안에 KakaoTalkTheme.css와 Images 폴더가 든 것.
 * 여기서는 CSS 글만 읽어서 대화방 바탕, 말풍선 그림과 늘어나는 자리, 글자 자리, 글자 색, 기본 프로필 그림을 찾는다.
 * 그림 자체는 app 쪽이 꺼내서 줄이고 저장한다. 속성 이름은 카카오 공식 테마 가이드를 따른다.
 */

/** 말풍선 그림: 'file.png' 14px 13px = 가로 14pt, 세로 13pt 자리의 한 줄이 늘어난다 */
export interface KthemeImage {
  file: string;
  capX: number;
  capY: number;
}

/** 위 · 왼쪽 · 아래 · 오른쪽 (pt). 말풍선 가장자리에서 글자까지 */
export type Insets = [number, number, number, number];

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
  /** 말풍선 그림과 늘어나는 자리. 첫 말풍선 · 이어지는 말풍선(group) */
  me: KthemeImage | null;
  meGroup: KthemeImage | null;
  other: KthemeImage | null;
  otherGroup: KthemeImage | null;
  /** 글자 자리 (-ios-title-edgeinsets) */
  meInsets: Insets | null;
  meGroupInsets: Insets | null;
  otherInsets: Insets | null;
  otherGroupInsets: Insets | null;
  /** 말풍선 글자 색 */
  meInk: string | null;
  otherInk: string | null;
  /** 입력창 바탕 색 (InputBarStyle-Chat) */
  inputBg: string | null;
  /** 사진 없는 사람의 기본 프로필 그림 (DefaultProfileStyle) */
  profileImage: string | null;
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

const px = (v: string) => Number.parseFloat(v);

/** "'a.png' 14px 13px" → 그림 이름과 늘어나는 자리. 숫자가 없으면 그림 가운데가 늘어난다(-1) */
export function imageSpec(v: string | undefined): KthemeImage | null {
  const file = unquote(v);
  if (!v || !file) return null;
  const nums = (v.replace(/['"][^'"]*['"]/, "").match(/-?\d+(\.\d+)?(?=px|\b)/g) ?? []).map(px);
  return { file, capX: nums[0] ?? -1, capY: nums[1] ?? -1 };
}

/** "12px 14px 10px 59px" → [위, 왼쪽, 아래, 오른쪽] */
export function insetsOf(v: string | undefined): Insets | null {
  const n = (v?.match(/-?\d+(\.\d+)?/g) ?? []).map(px);
  return n.length >= 4 ? [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 0] : null;
}

export function readKthemeCss(css: string): KthemeCss {
  const b = cssBlocks(css);
  const room = b.get("BackgroundStyle-ChatRoom");
  const send = b.get("MessageCellStyle-Send");
  const recv = b.get("MessageCellStyle-Receive");
  const me = imageSpec(send?.get("-ios-background-image") ?? send?.get("background-image"));
  const other = imageSpec(recv?.get("-ios-background-image") ?? recv?.get("background-image"));
  const meInsets = insetsOf(send?.get("-ios-title-edgeinsets"));
  const otherInsets = insetsOf(recv?.get("-ios-title-edgeinsets"));
  return {
    name: unquote(b.get("ManifestStyle")?.get("-kakaotalk-theme-name"))?.trim() || null,
    bg: color(room?.get("background-color")),
    bgImage: unquote(room?.get("-ios-background-image") ?? room?.get("background-image")),
    meImage: me?.file ?? null,
    otherImage: other?.file ?? null,
    me,
    meGroup: imageSpec(send?.get("-ios-group-background-image")) ?? me,
    other,
    otherGroup: imageSpec(recv?.get("-ios-group-background-image")) ?? other,
    meInsets,
    meGroupInsets: insetsOf(send?.get("-ios-group-title-edgeinsets")) ?? meInsets,
    otherInsets,
    otherGroupInsets: insetsOf(recv?.get("-ios-group-title-edgeinsets")) ?? otherInsets,
    meInk: color(send?.get("-ios-text-color")),
    otherInk: color(recv?.get("-ios-text-color")),
    inputBg: color(b.get("InputBarStyle-Chat")?.get("background-color")),
    profileImage: unquote(b.get("DefaultProfileStyle")?.get("-ios-profile-images")),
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
