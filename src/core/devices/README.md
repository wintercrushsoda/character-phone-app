# core/devices — 기기 등록·연결에 쓰는 공통 규칙

- 하는 일: 기기 이름 뽑기(브라우저 설명 → "iPhone · Safari"), 연결 숫자 6자리 다루기, 화면과 서버가 주고받는 모양(`api.ts`).
- 안 하는 일: 비밀번호·토큰 확인과 저장(`worker/objects/account`), 화면.
- 관련: `worker/routes`가 이 모양으로 답하고, `app/backend/remote`가 이 모양으로 받는다.
