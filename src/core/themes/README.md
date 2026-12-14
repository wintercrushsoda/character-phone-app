# core/themes — 폰 테마 · 채팅방 테마 (시안 M1·M2)

- 하는 일: 폰마다 저장한 테마 값을 화면이 바로 쓰는 값으로 채우고(`phoneThemeOf`, `chatThemeOf`), CSS 변수 묶음(`themeVars`, `chatVars`)으로 바꾼다. 포인트 색·위젯 재질·잠금 시계·아이콘 모양(T-01·T-05·T-06), 기본 채팅방 테마 4개·내 테마(T-02·T-03), 카카오톡 테마 파일(.ktheme)의 CSS 읽기(T-04). 글자 색은 바탕 밝기로 정한다(`isLight`).
- 안 하는 일: 화면(`app/screens/phoneSettings`), 압축 풀기와 말풍선 그림 색 읽기(`app/themes`).
