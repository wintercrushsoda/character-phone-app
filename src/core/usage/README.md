# core/usage — AI 사용량과 비용 한도

- 하는 일: AI 회사가 돌려준 실제 토큰 수를 모델 가격으로 바꿔 하루 × 페어 묶음에 더한다. 오늘·이번 달·페어별 합계와 비용 한도 상태(여유 / 80% 넘음 / 다 씀)를 계산한다.
- 안 하는 일: 저장(`app/state` 동작과 동기화 기록이 한다), 화면 그리기, 먼저 톡 횟수 한도(`core/budget`).
- 관련: `core/ai`(AI 부르기), `core/sync`(기록 이름 `usage:<날짜>:<페어>`, `spend:limit`), `worker/objects/account/first-talk.ts`(서버 먼저 톡도 여기에 더한다).
