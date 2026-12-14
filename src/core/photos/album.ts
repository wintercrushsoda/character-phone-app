/**
 * 사진첩 (X-01, 시안 X1). 사진 내용은 app 쪽 저장소에 있고, 여기는 목록 계산만 한다.
 * 대화방에서 보낸 사진도 그 폰의 사진첩에 함께 남는다 (시안 C-07 "보낸 사진은 사진첩에도 남아요").
 */

/** 사진 한 장의 정보 (내용 빼고) */
export interface PhotoMeta {
  id: string;
  /** 이 사진이 들어 있는 폰 */
  phoneId: string;
  /** 넣은 시각 */
  addedAt: number;
  width: number;
  height: number;
}

export interface PhotoMonth {
  /** "12월", 올해가 아니면 "2025년 12월" */
  label: string;
  items: PhotoMeta[];
}

/** 최근 것부터, 달마다 묶는다 */
export function groupByMonth(photos: readonly PhotoMeta[], now: number): PhotoMonth[] {
  const thisYear = new Date(now).getFullYear();
  const out: PhotoMonth[] = [];
  for (const p of [...photos].sort((a, b) => b.addedAt - a.addedAt)) {
    const d = new Date(p.addedAt);
    const month = `${d.getMonth() + 1}월`;
    const label = d.getFullYear() === thisYear ? month : `${d.getFullYear()}년 ${month}`;
    const last = out[out.length - 1];
    if (last?.label === label) last.items.push(p);
    else out.push({ label, items: [p] });
  }
  return out;
}

/** 최근 것부터 */
export function newestFirst(photos: readonly PhotoMeta[]): PhotoMeta[] {
  return [...photos].sort((a, b) => b.addedAt - a.addedAt);
}

/**
 * 메시지에 적는 사진 번호. 대화는 페어 것이고 사진은 폰 사진첩에 있어서 "폰ID:사진ID"로 적는다
 * (같은 페어가 다른 폰에 담겨도 어느 사진첩의 사진인지 안다).
 */
export const photoRef = (phoneId: string, id: string) => `${phoneId}:${id}`;

export function parsePhotoRef(ref: string): { phoneId: string; id: string } | null {
  const i = ref.lastIndexOf(":");
  if (i <= 0 || i === ref.length - 1) return null;
  return { phoneId: ref.slice(0, i), id: ref.slice(i + 1) };
}
