# core/initiative — 먼저 톡 계산

- 하는 일: 페어마다 "다음 먼저 톡을 언제, 어느 대화방에, 어떤 느낌으로 보낼지" 계산한다. 방해 금지 시간, 답 없는 먼저 톡이 쌓였을 때 멈추기, 오늘 보낸 횟수 세기(비용 한도용)도 여기서 한다.
- 안 하는 일: 실제로 AI를 부르고 저장하기 (화면은 `app/screens/messenger/FirstTalk`, 나중에 서버 알람), 한도 판단 (`core/budget`), 지시문 글 (`core/prompts`).
- 관련: 빈도 시간은 `INITIATIVE_GAP_MS` 한 곳에서 고친다. 결정 0028.
