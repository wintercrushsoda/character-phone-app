# core/install — 홈 화면 설치 정보 계산

- 하는 일: 폰마다 다른 설치 정보(매니페스트)와 아이콘 그림(SVG)을 만든다. 기기 종류(안드로이드·아이폰·PC, Safari인지) 판단 (S-01~S-04).
- 안 하는 일: 설치 버튼 누르기·안내 화면(`app/install`, `app/screens/install`), 주소로 내보내기(`worker`).
- 관련: 서버는 `/api/install/*`로 이 결과를 그대로 돌려준다. 저장하는 것은 없다.
