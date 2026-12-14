# app/install — 홈 화면 설치 (S-01~S-05)

- 하는 일: 주소에 맞는 설치 정보(매니페스트)·아이콘을 머리(head)에 넣기, 안드로이드 설치 창 붙잡아 두기, 설치했는지 기억하기, 오프라인용 서비스 워커 올리기.
- 안 하는 일: 안내 화면(`screens/install`), 설치 정보 계산(`core/install`), 알림(`app/push`).
- 관련: 서버 `/api/install/*`, `public/sw.js`. ① 바로 쓰기(`--mode quick`)에서는 아무것도 하지 않는다.
