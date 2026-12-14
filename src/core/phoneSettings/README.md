# core/phoneSettings — 폰 설정 값 (시안 L1)

- 하는 일: 폰마다 저장하는 자동 잠금 시간·새 메시지 배너·알림음을 화면이 바로 쓰는 값(`settingsOf`)으로 채운다. 예전 폰은 자동 잠금 5분, 배너·알림음 켜짐. 자동 잠금 고르기 목록과 이름 글자 수 한도. 아이콘을 바꿀 수 있는 앱 목록(`ICON_APPS`)과 바꾼 아이콘 읽기, 사진을 지우면 그 아이콘 되돌리기(L2).
- 안 하는 일: 화면(`app/screens/phoneSettings`), 실제로 잠그기(`app/shell/autoLock`).
