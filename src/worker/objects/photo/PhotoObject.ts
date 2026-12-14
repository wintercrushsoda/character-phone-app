import { DurableObject } from "cloudflare:workers";
import type { Env } from "@worker/env";

export type PhotoSize = "full" | "thumb";

/** 한 칸 최대 크기 (Durable Object 키-값 한 칸 한도 2MB, 결정 0018) */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/**
 * 사진 저장소 (Durable Object). 주인마다 하나: 폰 사진첩은 `phone:<폰ID>`, 캐릭터·나 사진은 `common`.
 * 주인마다 나눠서 저장소 하나 한도(1GB)에 몰리지 않게 한다. 사진 목록(정보)은 계정 저장소의 동기화 기록에 있고,
 * 여기는 내용(원본·작은 그림)만 둔다.
 */
export class PhotoObject extends DurableObject<Env> {
  async put(id: string, size: PhotoSize, bytes: ArrayBuffer): Promise<void> {
    await this.ctx.storage.put(`p:${id}:${size}`, new Uint8Array(bytes));
  }

  async get(id: string, size: PhotoSize): Promise<ArrayBuffer | null> {
    const v = await this.ctx.storage.get<Uint8Array>(`p:${id}:${size}`);
    if (!v) return null;
    return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength) as ArrayBuffer;
  }

  async remove(id: string): Promise<void> {
    await this.ctx.storage.delete([`p:${id}:full`, `p:${id}:thumb`]);
  }
}
