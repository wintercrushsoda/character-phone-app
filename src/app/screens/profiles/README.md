# screens/profiles — 캐릭터·나·페어 만들기와 편집

- 하는 일: 캐릭터·나 목록(폰 관리 → 메뉴), 캐릭터 편집(H1), 나 편집(H2), 페어 편집(H3), 폰의 페어 목록(J1), 새 페어(J2), 새 폰(J3), 꾸미기 · 배경(K1, PC는 K2 — `WallpaperEdit.tsx`, 모양은 `wallpaper.css`). 고친 것이 있을 때만 저장이 켜지고, 저장하지 않고 나가면 먼저 묻는다.
- 안 하는 일: 데이터 계산(`core/profiles`), 저장(`state/actions.ts`), 사진 저장(`app/photos`).
- 관련: 글귀는 `copy.ts`, 모양은 `profiles.css`. 캐릭터·나 편집은 `PersonForm.tsx` 하나를 같이 쓴다. 편집 공통 동작(고친 것 알기·나가기 확인)은 `useEditor.ts`. 아래에서 올라오는 고르기 창은 `parts/ListSheet.tsx`. 프로필 사진(H4): 사진 맞추기 화면 `parts/PhotoCrop.tsx`, "이렇게 보여요" `parts/PhotoPreview.tsx`. 맞춘 사진은 바로 저장해 두고, 저장하지 않고 나가면 지운다.
- 프로필(시안 S1 B안 · S2): `Lists.tsx`의 `ProfileList`가 캐릭터·나 두 묶음, 줄을 누르면 `QuickEdit.tsx` 편집 창(모바일 아래 · PC 오른쪽)에서 이름·설정을 바로 고치고 자동 저장. 사진·페어·지우기는 "자세히"로 전체 편집 화면 (결정 0027).
