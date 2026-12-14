# core/backup — 전체 백업 파일 계산

- 하는 일: 백업 파일 모양(`format.ts`), 만들기·요약(`make.ts`), 믿을 수 없는 파일을 검사하며 읽기(`parse.ts`), 백업 알림 때 계산(`due.ts`).
- 안 하는 일: 파일 저장·고르기, 사진 Blob 바꾸기, 저장소에 넣기. 브라우저 기능이라 `app/backup`이 맡는다.
- 관련: `docs/features.md` D-04~06, `core/sync`(ID 규칙), `core/photos`
