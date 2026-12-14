# app/theme — 디자인 값

- 하는 일: 색·서체·유리 재질·누름 효과 같은 디자인 값(`tokens.css`), 말풍선 색·모양(`.chat-theme` 변수), 폰마다 다른 색을 CSS 변수로 바꾸는 도구.
- 하는 일(테마): 위젯 유리는 폰 테마의 `--glass-a`·`--glass-blur`를 따른다(M1). 카카오톡 테마 파일(.ktheme, 속은 zip) 불러오기(`importKtheme`, T-04): 브라우저 압축 풀기(DecompressionStream)로 `KakaoTalkTheme.css`의 대화방 바탕 색과 말풍선 그림 가운데 색을 읽는다. 그림·글꼴은 가져오지 않는다.
- 안 하는 일: 화면 그리기. 테마 값 계산은 `core/themes`.
- 관련: 값의 기준은 `docs/DESIGN_STANDARD.md`. 바꾸면 두 곳을 같이 고친다.
- 하는 일(움직임): 화면 넘기기 움직임 값과 공통 모양(`motion.css`, 시안 M3). 앞뒤 이동 `.mo-push`·`.mo-under`, 아래 창 `.mo-sheet`·`.mo-scrim`. 움직임 줄이기면 180ms 투명도만.
