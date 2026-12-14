/**
 * AI 회사와 상관없이 쓰는 대화 묶음. core/prompts가 만들고, 회사별 파일이 자기 모양으로 바꿔 보낸다.
 */
export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  /** 이 차례에 내가 보낸 사진 번호 (메시지의 photoIds). 화면 쪽이 사진을 읽어 images로 채운다 */
  photoIds?: string[];
  /** AI에게 함께 보낼 사진 (C-07). 마지막 차례에만 채운다 */
  images?: ChatImage[];
}

/** AI에게 보내는 사진 한 장. JPEG를 base64 글자로 */
export interface ChatImage {
  mediaType: "image/jpeg";
  data: string;
}

export interface ChatPrompt {
  /** 지시문: 캐릭터·나·페어 설정과 답장 규칙 */
  system: string;
  /** 지금까지의 대화. 첫 번째와 마지막은 항상 user */
  turns: ChatTurn[];
  /** 마지막 user 말 뒤에 붙이는 지금 시각 안내. 매번 바뀌어서 지시문과 따로 둔다 */
  context: string;
}
