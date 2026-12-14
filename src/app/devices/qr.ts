import { encode } from "uqr";

/**
 * QR 그림을 SVG 길(path) 하나로 만든다. 라이브러리 uqr(MIT, 의존 없음)는 칸 배열만 만들고,
 * 그리기는 여기서 한다. 화면 색과 크기를 CSS로 정하려고 직접 그린다.
 */
export function qrPath(text: string): { size: number; d: string } {
  const qr = encode(text, { ecc: "M", border: 0 });
  let d = "";
  qr.data.forEach((row, y) => {
    row.forEach((on, x) => {
      if (on) d += `M${x} ${y}h1v1h-1z`;
    });
  });
  return { size: qr.size, d };
}
