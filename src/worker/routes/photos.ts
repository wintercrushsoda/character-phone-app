import type { RecordChange } from "@core/sync";
import type { Env } from "@worker/env";
import { PHOTO_MAX_BYTES } from "@worker/objects";
import { fail, ok } from "./http";

/** 사진 내용 주소: /api/photos/<주인>/<번호>/<full|thumb>. 주인은 폰ID 또는 common */
const PHOTO = /^\/api\/photos\/([A-Za-z0-9_-]{1,64})\/([A-Za-z0-9_-]{1,64})\/(full|thumb)$/;
/** 동기화 기록 이름 photo:<주인>:<번호> */
const PHOTO_RECORD = /^photo:([A-Za-z0-9_-]{1,64}):([A-Za-z0-9_-]{1,64})$/;

const store = (env: Env, owner: string) =>
  env.PHOTOS.get(env.PHOTOS.idFromName(owner === "common" ? "common" : `phone:${owner}`));

/**
 * 사진 내용 올리기·받기 (등록된 기기만, 결정 0018). 사진 목록은 동기화 기록(`photo:<주인>:<번호>`)이 맡는다.
 * 처리할 주소가 아니면 null.
 */
export async function handlePhotos(request: Request, env: Env): Promise<Response | null> {
  const m = new URL(request.url).pathname.match(PHOTO);
  if (!m) return null;
  const [, owner = "", id = "", size] = m;
  const which = size === "thumb" ? "thumb" : "full";
  if (request.method === "GET") {
    const bytes = await store(env, owner).get(id, which);
    if (!bytes) return fail("not-found");
    // 같은 번호의 사진 내용은 바뀌지 않는다 (고치면 새 번호). 이 기기 브라우저에만 오래 둔다
    return new Response(bytes, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  }
  if (request.method === "PUT") {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0) return fail("bad-request");
    if (bytes.byteLength > PHOTO_MAX_BYTES) return fail("too-large");
    await store(env, owner).put(id, which, bytes);
    return ok();
  }
  return fail("not-found");
}

/** 동기화로 지운 사진(값 null)은 내용도 바로 지운다 (결정 0018-6) */
export async function dropDeletedPhotos(env: Env, changes: readonly RecordChange[]) {
  await Promise.all(
    changes
      .filter((c) => c.value === null)
      .map((c) => c.key.match(PHOTO_RECORD))
      .filter((m): m is RegExpMatchArray => m !== null)
      .map(([, owner = "", id = ""]) => store(env, owner).remove(id)),
  );
}
