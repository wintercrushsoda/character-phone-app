# core/ai — AI 연결 규칙

- 하는 일: AI 회사(Claude, Gemini)마다 지켜야 할 규칙과 모델 목록, 이 기기에 저장하는 AI 설정 모양, 오류 종류(A-06), Gemini 요청·응답 모양 바꾸기.
- 안 하는 일: 실제 요청 보내기(`app/ai`), 지시문 쓰기(`core/prompts`), 키를 잠그고 대신 보내기(서버 `worker/routes/ai.ts`). 화면과 서버가 같이 쓰는 모양은 `server.ts`.
- 관련: 새 AI는 이 폴더에 파일 하나를 추가하고 `models.ts`에 등록한 뒤, `app/ai`에 보내는 파일을 더한다.
