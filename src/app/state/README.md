# app/state — 화면 상태

- 하는 일: 계정 데이터를 한곳에서 들고(저장통 `store.ts`), 바꾸는 동작을 모아 두고(`actions.ts`), 화면에 나눠 준다(`AccountProvider.tsx`). 지금 주소(`route.ts`: 주소 모양 표 한 곳, `navigate`·`goBack`), 시각·배터리·화면 크기도 여기서.
- 안 하는 일: 화면 그리기, 저장 방식 정하기(`app/backend`), 계산(`core`).
- 관련: 화면은 `useAccountData()`로 읽고 `useActions()`로 바꾼다. 데이터를 바꾸는 새 기능은 `actions.ts`에 동작 하나를 더한다.
- 뒤로 가기(`back.ts`): 주소가 안 바뀌는 화면(앱 · 대화방 · 아래 창 등)도 열릴 때 브라우저 기록을 한 칸 쌓는다(`useBackLayer`). 브라우저·기기 뒤로 가기는 맨 위 화면부터 하나씩 닫고, 주소를 바로 열고 들어오면 기록 맨 앞에 폰 관리 칸을 깐다.
