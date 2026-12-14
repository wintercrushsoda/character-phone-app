# app/devices — 기기 등록·연결 (② 내 서버)

- 하는 일: 서버의 기기 주소(`/api/session`, `/api/setup/register`, `/api/devices`, `/api/pair-device/*`)를 부르고, 이 기기가 등록됐는지(`useSession`)를 앱 전체에 알려 준다. QR 그림 만들기(`qrPath`, 라이브러리 uqr).
- 안 하는 일: 화면 그리기(`screens/devices`), 데이터 저장(`backend`).
- 관련: 주고받는 모양 `core/devices`, 결정 0014, 서버 `worker/routes/api.ts`.
