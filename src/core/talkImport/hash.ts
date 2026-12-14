/**
 * 1차 메모를 다시 쓰기 위한 열쇠. 같은 모델·이름·묶음 글이면 같은 열쇠가 나온다.
 * 탭을 닫았다가 같은 파일을 다시 넣으면, 이미 읽은 묶음은 다시 보내지 않는다(돈이 두 번 나가지 않게).
 * 글 자체는 저장하지 않고 짧은 지문(FNV-1a 두 갈래 + 길이)만 쓴다.
 */
export function noteKey(reader: string, character: string, me: string, part: string): string {
  const text = `${reader}\u0000${character}\u0000${me}\u0000${part}`;
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
  }
  return `${a.toString(36)}${b.toString(36)}-${text.length.toString(36)}`;
}
