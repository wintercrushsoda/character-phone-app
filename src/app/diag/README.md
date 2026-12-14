# app/diag — 진단 정보 모으기

- 하는 일: 새 버전 확인(D-08, `update.ts`), 진단 정보(D-07) 값 모으기(서버 상태·기기·화면 크기), 마지막 오류 하나 기억(키는 가린 뒤 저장), 클립보드에 복사, 앱 버전(빌드 때 넣은 값).
- 안 하는 일: 글 모양 만들기·키 가리기 규칙(`core/diag`), 버튼 화면(`screens/settings`).
- 관련: `docs/features.md` D-07. 버전 값은 `vite.config.ts`의 `define`이 넣는다.
