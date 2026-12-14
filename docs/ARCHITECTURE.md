# 구조 한 장 요약

처음 보는 사람은 이 문서부터 읽는다. 5분이면 프로젝트 전체를 파악할 수 있게 쓴다.

## 1. 데이터 관계

```
계정 (주인 한 명)
 ├─ 캐릭터 여러 명      ┐
 ├─ 나(페르소나) 여러 명 ┘→ 조합해서 페어를 만든다
 └─ 폰 여러 대
     └─ 페어 여러 개 (제한 없음)
         └─ 대화방 여러 개 · 기억 · 먼저 톡 설정
```

| 단위         | 담는 것                                                |
| ------------ | ------------------------------------------------------ |
| 캐릭터       | 이름, 사진, 성격, 말투 예시                            |
| 나(페르소나) | 내 이름, 내 사진, 내 설정                              |
| 페어         | 캐릭터 × 나. 관계, 기억, 대화방, 먼저 톡 설정          |
| 폰           | 잠금화면, 홈, 테마, 미니앱 데이터. 담고 있는 페어 목록 |

## 2. 서버 저장소 (Durable Object)

| 저장소 | 개수     | 담는 것                                                                                                                   |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------- |
| 계정   | 1개      | 연결된 기기, 동기화 기록(캐릭터·나·페어·폰·대화방·메시지·메모, `core/sync`), 계정 전체 비용 한도, 먼저 톡 알람(결정 0029) |
| 사진   | 주인마다 | 사진 내용(원본·작은 그림). 폰마다 하나 + 캐릭터·나 사진 하나(`common`)                                                    |

글 데이터(폰·페어·메모 포함)는 계정 저장소 한곳에 기록으로 두고, 큰 사진만 주인마다 나눈다 (결정 0020). 먼저 톡 알람도 계정 저장소 하나에 둔다 (결정 0029). 알림 구독(기기마다 하나)도 계정 저장소에 둔다 (결정 0032).

## 3. 폴더 구조

```
character-phone/
├─ README.md               프로젝트 소개 · 실행 방법
├─ CLAUDE.md               작업 규칙
├─ docs/
│  ├─ ARCHITECTURE.md      이 문서
│  ├─ PLAN.md              기획서
│  ├─ features.md          기능 체크리스트
│  └─ decisions/           "왜 이렇게 했는지" 기록
│
├─ src/
│  ├─ core/                ① 공통 두뇌: 화면·서버가 같이 쓰는 순수 로직
│  │  ├─ types/            character · persona · pair · phone · message · account
│  │  ├─ summary/          화면에 보여 줄 값 계산 (안 읽은 수, 알림, D+, 날짜 글자)
│  │  ├─ chat/             메신저 계산 (메시지 넣기·지우기, 말풍선 묶기, 답장 나누기, 답장 규칙)
│  │  ├─ profiles/         캐릭터·나·페어 계산 (만들기·고치기·지우기, 목록 줄, 페어 링크)
│  │  ├─ sample/           처음 실행할 때 넣는 예시 폰
│  │  ├─ ai/               provider.ts(규칙) · claude.ts · gemini.ts · models.ts
│  │  ├─ prompts/          지시문 글 파일(.md) · build.ts
│  │  ├─ initiative/       다음 "먼저 톡" 시각 계산 · 방해 금지 시간
│  │  ├─ devices/          기기 이름 · 연결 숫자 · 화면↔서버 주고받는 모양
│  │  ├─ install/          홈 화면 설치 정보(매니페스트)·아이콘 그림·앱 마크 · 기기 종류
│  │  ├─ sync/             여러 기기 변경 합치기
│  │  ├─ diag/             진단 정보 글 만들기 · 키 가리기 · 새 버전 비교 (결정 0036)
│  │  ├─ talkImport/       다른 곳 대화 가져오기: .txt 읽기 · 나누기 · 예상 비용 · 분석 지시문 (결정 0038)
│  │  ├─ guide/            처음 쓰는 사람 길잡이: 넘기기·건너뛰기·다시 열기 계산 (결정 0040)
│  │  ├─ backup/           백업 파일 모양 · 믿지 않고 검사하며 읽기 · 알림 때 계산
│  │  ├─ themes/           폰 테마 · 채팅방 테마 값과 CSS 변수, 테마 파일 CSS 읽기
│  │  └─ budget/           비용 안전장치 계산 (페어별 + 계정 전체)
│  │
│  ├─ app/                 ② 화면 (React)
│  │  ├─ main.tsx          ★ 화면 쪽 시작점
│  │  ├─ routes.tsx        주소 → 화면 연결 (② `/p/<폰ID>/`, ① `#/p/<폰ID>`, 앱 바로가기 `/p/<폰ID>/<앱>/`)
│  │  ├─ shell/            폰 틀: 상태바 · 홈바 · 화면 전환
│  │  ├─ screens/          phones/ · profiles/(캐릭터·나·페어) · lock/ · passcode/
│  │  │                    install/(설치 안내 E0·E3·E6) · guide/(처음 쓰는 사람 길잡이 W1·W2) · home/ · messenger/ · settings/ · phoneSettings/(폰 설정 앱) · photos/(사진첩) · backup/
│  │  ├─ mini-apps/        photos/ · notes/ · calendar/ · clock/ · calculator/ · registry.ts
│  │  ├─ ui/               버튼 · 시트 · 토스트 · 아바타 같은 공용 부품
│  │  ├─ theme/            디자인 값(tokens.css) · 테마 · 테마 파일 불러오기
│  │  ├─ state/            데이터 저장통 · 바꾸는 동작(actions) · 지금 주소·시각
│  │  ├─ ai/               AI 설정(이 기기 저장) · Claude·Gemini 부르기 · 답장 만드는 곳
│  │  ├─ photos/           사진 줄이기 · 이 기기 IndexedDB에 폰마다 저장 (결정 0018)
│  │  ├─ guide/            길잡이를 어디까지 했는지 이 기기에 기억 (결정 0040)
│  │  ├─ backup/           백업 파일 내려받기·불러오기 · 마지막 백업 기억 (결정 0031)
│  │  ├─ diag/             진단 값 모으기 · 마지막 오류 기억 · 새 버전 확인 · 앱 버전 (결정 0036)
│  │  ├─ install/          설치 정보 머리에 넣기 · 설치 창 · 설치 기억 · 오프라인 서비스 워커 올리기 (결정 0033)
│  │  ├─ tab/              브라우저 탭 아이콘·제목 · 다른 탭을 보는 동안 온 답장 수 (결정 0043)
│  │  ├─ customApps/       내 앱 폴더를 찾아 홈 빈칸에 붙이기 · 공통 틀 · 값 기억 (결정 0021)
│  │  └─ backend/          저장 담당
│  │     ├─ types.ts       규칙 (무엇을 저장·불러오는지)
│  │     ├─ local/         서버 없는 모드 (브라우저에 저장)
│  │     └─ remote/        서버 모드 (Worker와 통신)
│  │
│  ├─ worker/              ③ 서버 (Cloudflare)
│  │  ├─ index.ts          ★ 서버 쪽 시작점: 주소별로 나눠 보내기
│  │  ├─ routes/           health · pair-device(기기 연결) · phones · ai · push · install(설치 정보)
│  │  ├─ objects/          account/(기기·동기화 기록) · photo/(사진 내용)
│  │  ├─ push/             웹 푸시 보내기
│  │  └─ security/         로그인 확인 · 키 암호화 · 요청 횟수 제한
│  │
│  ├─ sw/                  ④ 서비스 워커 자리 (지금은 public/sw.js 하나가 알림·오프라인을 맡는다, 결정 0032·0033)
│  ├─ personal/            ⑤ 나만 쓰는 것 (공개용에서 자동 제외)
│  └─ custom-apps/         ⑥ 내 앱: 받은 사람이 폴더를 넣으면 홈에 앱이 생긴다 (README 참고)
│
├─ public/                 아이콘(icons/) · 기본 이미지 · sw.js(알림 + 오프라인 서비스 워커)
├─ tests/e2e/              브라우저 자동 테스트 (① 바로 쓰기 · ② 내 서버 각각)
├─ scripts/                폴더 규칙 검사 · (나중에) 공개용 내보내기 · 비밀값 검사
├─ .github/workflows/      GitHub에 올릴 때마다 자동 검사
├─ index.html              화면 시작 파일
├─ package.json            명령어와 사용하는 도구 목록
├─ vite.config.ts          빌드 설정 (② 기본 / ① --mode quick)
├─ wrangler.jsonc          Cloudflare 배포 설정
├─ tsconfig.*.json         층마다 따로: core · app · worker · node
└─ biome.json · vitest.config.ts · playwright.config.ts
```

> 이름 주의: 서버의 기기 연결 주소는 `pair-device`로 쓴다. 데이터 단위 "페어(pair)"와 헷갈리지 않게 하기 위해서다.

### 화면 폴더 하나의 모양

모든 화면 폴더가 같은 모양이라, 하나를 익히면 나머지도 바로 읽힌다.

```
screens/messenger/
├─ index.ts           밖에 공개하는 것 (다른 폴더는 이 파일만 가져다 씀)
├─ MessengerApp.tsx   화면 본체 (친구 목록 → 대화방)
├─ parts/             FriendList.tsx · ChatRoom.tsx · MessageRow.tsx · Composer.tsx …
├─ useChat.ts         화면 동작 (보내기, 받기, 지우기)
├─ copy.ts            화면 글귀 전부
├─ timing.ts          움직임 시간
├─ menus.ts           메뉴 항목 목록
└─ README.md          3줄 설명: 하는 일 / 안 하는 일 / 관련 폴더
```

계산은 화면 폴더가 아니라 `core/`에 두고 테스트도 거기서 한다 (예: 말풍선 묶기 `core/chat`).

### 데이터가 흐르는 길

```
저장소(backend) ─불러오기→ 저장통(state/store.ts) ─useAccountData()→ 화면
화면 ─useActions()→ 동작(state/actions.ts) ─core 계산→ 저장통 ─바뀐 칸만→ 저장소
```

- 화면은 데이터를 직접 고치지 않는다. 바꾸는 일은 모두 `actions.ts`의 이름 붙은 동작으로 한다.
- 캐릭터 답장은 `useReplySource()`가 주는 곳에서 받는다. 지금은 예시 답장, AI 연결이 생기면 `AccountProvider` 한 곳만 바꾼다.

## 4. 규칙 7가지

1. **의존 방향은 한쪽으로만.** `app`과 `worker`는 `core`를 쓸 수 있다. `app`과 `worker`는 서로 가져다 쓰지 않는다. `core`는 브라우저·Cloudflare 기능을 쓰지 않는 순수 로직만 둔다. 두 가지로 자동으로 막는다: 층마다 tsconfig를 따로 둬서 `core`에서 `document` 같은 걸 쓰면 타입 검사가 실패하고, `npm run boundaries`가 import 방향을 검사한다.
2. **폴더 입구는 `index.ts` 하나.** 다른 폴더는 `@app/backend`처럼 입구로만 가져다 쓴다. 같은 폴더 안에서는 상대 경로(`./`)를 쓴다. `npm run boundaries`가 검사한다.
3. **종류별이 아니라 기능별로 묶는다.** `components/`, `utils/` 같은 종류별 폴더를 만들지 않는다.
4. **확장은 "폴더 추가 + 한 줄 등록".** 새 미니앱은 `mini-apps/`에 폴더를 만들고 `registry.ts`에 한 줄. 새 AI는 `core/ai/`에 파일 하나.
5. **개인용은 연결 지점 하나만.** `personal/index.ts`가 미니앱·테마 등을 끼워 넣는 유일한 통로다. 공개용으로 내보낼 때 빈 파일로 바뀐다.
6. **폴더마다 3줄 README.** 하는 일 / 안 하는 일 / 관련 폴더.
7. **파일은 300줄 이하 권장.** 길어지면 `parts/`로 나눈다.

## 5. 이름 규칙

| 대상            | 규칙                     | 예                             |
| --------------- | ------------------------ | ------------------------------ |
| 폴더            | 소문자-하이픈            | `mini-apps`, `pair-device`     |
| React 화면·부품 | 대문자로 시작            | `ChatScreen.tsx`, `Bubble.tsx` |
| 그 밖의 코드    | 소문자로 시작            | `useChat.ts`, `schedule.ts`    |
| 테스트          | 원래 파일 이름 + `.test` | `schedule.test.ts`             |

## 6. 고칠 곳 찾기

| 바꾸고 싶은 것                   | 고칠 곳                                                 |
| -------------------------------- | ------------------------------------------------------- |
| 색·유리 재질·간격 같은 디자인 값 | `app/theme/tokens.css` (+ `docs/DESIGN_STANDARD.md`)    |
| 말풍선 색·모양 (채팅방 테마)     | `tokens.css`의 `.chat-theme` 변수                       |
| 화면 글귀                        | 각 화면 폴더의 `copy.ts` (메신저, 캐릭터·나·페어)       |
| 움직임 시간                      | 각 화면 폴더의 `timing.ts` (메신저)                     |
| 메뉴 항목 더하기·빼기            | 각 화면 폴더의 `menus.ts` (메신저)                      |
| 홈 화면에서 여는 앱              | `app/routes.tsx`의 `PHONE_APPS` + `HomeAppId`           |
| 새 주소(폰 밖 화면)              | `app/state/route.ts`의 `PATTERNS` + `routes.tsx`        |
| 편집 화면의 저장·나가기 확인     | `screens/profiles/useEditor.ts`                         |
| 데이터를 바꾸는 새 동작          | `app/state/actions.ts` (계산은 `core/`)                 |
| 캐릭터 답장을 누가 만드는지      | `app/state/AccountProvider.tsx`의 `replies`             |
| AI에게 보내는 지시문 글          | `core/prompts/text.ts`                                  |
| AI 모델 목록·생각 깊이 값        | `core/ai/models.ts` · `claude.ts` · `gemini.ts`         |
| AI 오류 안내 글귀                | `screens/messenger/copy.ts`의 `AI_ERROR`                |
| 새 폰의 색 목록                  | `core/profiles/phones.ts`의 `PHONE_PALETTES`            |
| 폰에 페어 담기·빼기·순서 계산    | `core/profiles/phones.ts`                               |
| 서버 주소(`/api/*`) 더하기       | `worker/routes/api.ts` (+ 모양은 `core/devices/api.ts`) |
| 비밀번호 틀림·연결 숫자 제한     | `worker/objects/account/service.ts` 맨 위 숫자          |

## 7. 읽는 순서

1. 이 문서
2. 화면: `src/app/main.tsx` → `routes.tsx` → `screens/`
3. 서버: `src/worker/index.ts` → `routes/` → `objects/`
4. 규칙·계산: `src/core/` (화면과 서버를 몰라도 읽을 수 있다)
