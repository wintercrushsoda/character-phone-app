/**
 * 아주 작은 압축(zip) 읽기. 테마 파일(.ktheme)에서 CSS와 그림 몇 장만 꺼내려고 쓴다.
 * 패키지를 새로 넣지 않으려고 브라우저의 압축 풀기(DecompressionStream)를 쓴다.
 * 암호 걸린 압축·여러 조각 압축은 읽지 않는다.
 */

export interface ZipEntry {
  name: string;
  read: () => Promise<Uint8Array>;
}

/** 압축 안 파일 목록. zip이 아니면 오류 */
export function listZip(buf: ArrayBuffer): ZipEntry[] {
  const v = new DataView(buf);
  // 맨 끝의 "목록 끝" 표시(0x06054b50)를 뒤에서부터 찾는다 (뒤에 붙은 설명은 최대 64KB)
  let end = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65_557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("zip 아님");
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const utf8 = new TextDecoder();
  const out: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("zip 목록이 깨졌어요");
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = utf8.decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    out.push({
      name,
      read: async () => {
        const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
        const raw = new Uint8Array(buf, start, size);
        if (method === 0) return raw;
        if (method !== 8) throw new Error("모르는 압축 방식");
        const stream = new Blob([raw as Uint8Array<ArrayBuffer>])
          .stream()
          .pipeThrough(new DecompressionStream("deflate-raw"));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      },
    });
  }
  return out;
}
