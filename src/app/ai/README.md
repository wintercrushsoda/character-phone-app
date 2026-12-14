# app/ai — AI에 보내기

- 하는 일: 키를 어디에 둘지 정하기(`mode.ts`·`keys.ts`: ① 이 기기, ② 내 서버), 이 기기에 저장한 AI 설정(키·회사·모델·생각 깊이), 키 확인(A-05), 고른 회사에 답장 요청을 보내고 글자가 오는 대로 받기(A-04), 회사 오류를 안내 종류(A-06)로 바꾸기.
- 안 하는 일: 지시문 쓰기(`core/prompts`), 오류 안내 화면(`screens/messenger`), 키를 서버에 잠그기(서버 `worker/routes/ai.ts`).
- 관련: 규칙·모델 목록은 `core/ai`. 화면은 `state`의 `useReplySource()`로만 답장을 받는다.
