# screens/profiles — 캐릭터·나·페어 만들기와 편집

- 하는 일: 캐릭터·나 목록(폰 관리 → 메뉴), 캐릭터 편집(H1), 나 편집(H2), 페어 편집(H3), 폰의 페어 목록(J1), 새 페어(J2), 새 폰(J3), 꾸미기 · 배경(K1, PC는 K2 — `WallpaperEdit.tsx`, 모양은 `wallpaper.css`). 고친 것이 있을 때만 저장이 켜지고, 저장하지 않고 나가면 먼저 묻는다.
- 안 하는 일: 데이터 계산(`core/profiles`), 저장(`state/actions.ts`), 사진 저장(`app/photos`).
- 관련: 글귀는 `copy.ts`, 모양은 `profiles.css`. 캐릭터·나 편집은 `PersonForm.tsx` 하나를 같이 쓴다. 편집 공통 동작(고친 것 알기·나가기 확인)은 `useEditor.ts`. 아래에서 올라오는 고르기 창은 `parts/ListSheet.tsx`. 프로필 사진(H4): 사진 맞추기 화면 `parts/PhotoCrop.tsx`, "이렇게 보여요" `parts/PhotoPreview.tsx`. 맞춘 사진은 바로 저장해 두고, 저장하지 않고 나가면 지운다.
- 프로필(시안 S1 B안 · S2): `Lists.tsx`의 `ProfileList`가 캐릭터·나 두 묶음, 줄을 누르면 `QuickEdit.tsx` 편집 창(모바일 아래 · PC 오른쪽)에서 이름·설정을 바로 고치고 자동 저장. 사진·페어·지우기는 "자세히"로 전체 편집 화면 (결정 0027).
- 다른 곳 대화 가져오기(시안 I1 · I2): 페어 편집의 "지금까지의 이야기" 밑 입구 `parts/ImportEntry.tsx`, 창 `parts/ImportTalk.tsx`(넣기 → 확인 → 결과 초안, 단계 내용은 `parts/ImportSteps.tsx`), 모양은 `importTalk.css`. 읽기·나누기·비용·지시문은 `core/talkImport`, AI 부르기는 `app/ai/talkImport.ts`.
- 대화 파일로 시작하기(시안 N1 · N2): 새 페어·새 폰의 시작 카드 `StartChoice`와 새 캐릭터 만들기 창 `StartFromTalk`(`parts/StartFromTalk.tsx`, 모양은 `startTalk.css`). 확인 단계(범위·모델별 값·예상 시간)는 `parts/ImportCheck.tsx`. 창 밖에 두는 분석 상태는 `parts/importSession.ts`, 탭을 닫아도 이어 하도록 남기는 곳은 `parts/importSaved.ts`, 끝남·멈춤 배너는 `parts/ImportBanner.tsx`(App에 하나), 비용 % 카드는 `parts/ImportSpend.tsx`. 진행 알약은 `app/shell/BgPill.tsx`.
