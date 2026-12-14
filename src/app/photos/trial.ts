import type { PhotoMeta } from "@core/photos";
import { useEffect, useRef } from "react";
import { addPhotos, removePhoto } from "./photos";

/**
 * 배경을 고르면서 "넣어 보기"만 한 사진 (결정 0024-11).
 *
 * 꾸미기 화면에서 다른 앨범의 사진을 넣으면 미리 보기를 위해 사진첩에 잠깐 넣는다.
 * 저장할 때 실제로 쓴 사진만 남기고 나머지는 지운다. 저장하지 않고 나가면 모두 지운다.
 * 창을 그냥 닫아서 못 지운 사진은 다음에 꾸미기 화면을 열 때 지운다.
 */
const KEY = "photo-trials";

type Pending = Record<string, string[]>;

function readPending(): Pending {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Pending;
  } catch {
    return {};
  }
}

function writePending(phoneId: string, ids: readonly string[]) {
  const all = readPending();
  if (ids.length) all[phoneId] = [...ids];
  else delete all[phoneId];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // 저장 공간이 막혀 있으면 이번 화면에서만 기억한다
  }
}

export interface PhotoTrials {
  /** 사진 한 장을 넣어 보기로 넣는다 */
  add: (file: Blob) => Promise<PhotoMeta | undefined>;
  /** 저장: 넣어 본 사진 중 keep에 든 것만 남기고 나머지는 지운다 */
  settle: (keep: readonly string[]) => void;
}

export function usePhotoTrials(phoneId: string): PhotoTrials {
  const ids = useRef<string[]>([]);

  useEffect(() => {
    // 지난번에 못 지운 사진부터 정리
    for (const id of readPending()[phoneId] ?? []) void removePhoto(phoneId, id);
    writePending(phoneId, []);
    const mine = ids.current;
    // 저장하지 않고 나가면 넣어 본 사진을 모두 지운다
    return () => {
      for (const id of mine) void removePhoto(phoneId, id);
      mine.length = 0;
      writePending(phoneId, []);
    };
  }, [phoneId]);

  const add = async (file: Blob) => {
    const [added] = await addPhotos(phoneId, [file]).catch(() => []);
    if (!added) return undefined;
    ids.current.push(added.id);
    writePending(phoneId, ids.current);
    return added;
  };

  const settle = (keep: readonly string[]) => {
    const drop = ids.current.filter((id) => !keep.includes(id));
    for (const id of drop) void removePhoto(phoneId, id);
    ids.current.length = 0;
    writePending(phoneId, []);
  };

  return { add, settle };
}
