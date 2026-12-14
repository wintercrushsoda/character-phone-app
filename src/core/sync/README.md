# core/sync — 여러 기기 동기화 계산 (D-03)

- 하는 일: 계정 데이터 ↔ 기록(record) 바꾸기, 칸 하나에서 바뀐 기록 찾기, 받은 기록 넣기. 서버와 주고받는 모양.
- 안 하는 일: 보내기·받기(`app/backend/remote`), 저장(`worker/objects/account`).
- 관련: 결정 0020 (`docs/decisions/0020-device-sync.md`). 같은 기록을 두 기기가 동시에 고치면 서버에 나중에 닿은 쪽이 남는다.
