/** 글을 .txt 파일로 내려받는다 (대화 내보내기) */
export function downloadText(fileName: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(a.href);
}
