# core/talkImport — 다른 곳 대화 가져오기 계산

- 하는 일: 추출 도구가 만든 .txt(티팟 text-extraction 모양)·붙여넣은 글 읽기, AI가 읽을 크기로 나누기, 예상 비용, 분석 지시문, AI 답(JSON) 읽기, 고른 줄을 페어·캐릭터 글에 넣기.
- 안 하는 일: 파일 고르기·AI 부르기(`app/ai`), 가져오기 창(`app/screens/profiles`), 다른 사이트에 접속하기(하지 않는다).
- 관련 폴더: `core/prompts`(대화 답장 지시문), `core/ai`(AI 회사·모델).
