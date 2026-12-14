# worker/objects — 서버 저장소 (Durable Object)

- 하는 일: `account/` 계정 저장소(기기 등록·기기 목록·새 기기 연결·동기화 기록 `sync.ts` + 웹소켓 알림). `photo/` 사진 저장소(주인마다 사진 내용). 먼저 톡 알람(`first-talk.ts`, 결정 0029)도 계정 저장소에 있다.
- 안 하는 일: 주소 나누기·쿠키(`routes`), 토큰 만들기(`security`).
- 관련: 일은 `AccountService`가 하고 `AccountObject`는 이어 주기만 한다. 테스트는 `MemoryStore`로.
