# AI 에이전트 작업 안내

이 저장소에서 코드를 고치는 AI 코딩 도구(Claude Code, Codex, Cursor 등)가 먼저 읽는 파일이다.
이 저장소는 원본 "캐릭터 폰"의 공개 사본(또는 그 복사본)이다. 사람에게 보여 줄 안내는 `MAKE-WITH-AI.md`에 있다.

## 먼저 읽을 것

1. `docs/ARCHITECTURE.md` — 구조 한 장 요약. 폴더마다 하는 일, 고칠 곳 찾기 표가 있다.
2. `docs/DESIGN_STANDARD.md` — 화면을 만들거나 바꿀 때 따르는 디자인 기준(색·유리 재질·움직임·금지 목록).
3. 고치려는 폴더의 `README.md` — 하는 일 / 안 하는 일 / 관련 폴더 3줄.

두 문서에 나오는 "결정 00xx"는 원본 저장소의 개발 기록 번호다. 이 사본에는 없으니 찾지 않아도 된다.

## 무엇으로 만들었나

- 화면: React + TypeScript, Vite로 빌드
- 서버: Cloudflare Workers + Durable Objects (`src/worker/`)
- 두 가지 빌드: ② 내 서버(`dist/`, 기본) · ① 바로 쓰기(`dist-quick/`, `--mode quick`, 서버 없이 브라우저에만 저장)
- 검사: Biome(코드 모양), Vitest(단위 테스트), Playwright(브라우저 테스트)

## 명령어

Node 22.19 이상(`.nvmrc`). 처음 한 번 `npm ci`.

| 하는 일                         | 명령               |
| ------------------------------- | ------------------ |
| 내 컴퓨터에서 켜 보기           | `npm run dev`      |
| 타입·코드 모양·폴더 규칙·테스트 | `npm run check`    |
| 코드 모양 자동 정리             | `npm run format`   |
| 빌드 (두 가지 모두)             | `npm run build`    |
| 브라우저 테스트 (build 먼저)    | `npm run test:e2e` |

- 로컬에서 서버 비밀값이 필요하면 `.dev.vars.example`을 `.dev.vars`로 복사해 쓴다. `.dev.vars`는 올리지 않는다.
- Playwright 브라우저 버전이 맞지 않으면 `PW_CHROMIUM_PATH`에 크로미움 위치를 넣는다.

## 끝내기 전에

- `npm run check`와 `npm run build`가 꼭 통과해야 한다.
- 화면이나 서버 동작을 바꿨으면 `npm run test:e2e`도 돌린다.
- 무엇을 바꿨는지 사람에게 쉬운 한국어로 짧게 알린다.

## 코드 규칙

1. **의존 방향은 한쪽으로.** `app`과 `worker`는 `core`를 쓸 수 있고, 서로는 가져다 쓰지 않는다. `core`는 브라우저·Cloudflare 기능 없이 순수 로직만 둔다. `npm run boundaries`가 검사한다. 검사를 끄지 말고 구조를 고친다.
2. **폴더 입구는 `index.ts` 하나.** 다른 폴더는 `@app/...`, `@core/...` 입구로만 가져다 쓴다.
3. **기능별로 묶는다.** `components/`, `utils/` 같은 종류별 폴더를 만들지 않는다.
4. **계산은 `core/`에, 테스트도 거기서.** 화면은 데이터를 직접 고치지 않고 `app/state/actions.ts`의 동작을 쓴다.
5. **화면 글귀는 각 화면 폴더의 `copy.ts`에.** 문서·주석·화면 글은 한국어, 전문 용어는 쉬운 말로.
6. **파일은 300줄 이하 권장.** 길어지면 `parts/`로 나눈다.
7. **테스트를 건너뛰거나 지워서 통과시키지 않는다.**

## 지켜야 할 것

- **API 키·비밀번호 같은 비밀값을 코드·문서·커밋에 넣지 않는다.** 비밀값은 Cloudflare 대시보드나 `.dev.vars`에만.
- **`wrangler.jsonc`의 `"name"`(Worker 이름)은 바꾸지 않는다.** 바뀌면 Cloudflare에 새 Worker가 생겨 지금까지의 폰·대화가 안 보인다.
- **`src/personal/index.ts`는 빈 설정으로 둔다.** 개인용 확장을 끼워 넣는 통로다.
- 새 패키지는 꼭 필요할 때만 넣는다.
- 화면을 크게 바꾸기 전에는 사람에게 어떻게 바꿀지 먼저 보여 주고 확인받는다.

## 자주 하는 일

- **홈 화면에 새 앱 하나 넣기**: `src/custom-apps/`에 폴더 하나. 그 폴더의 `README.md`와 예시 `water/`를 따른다. 다른 폴더는 고치지 않는다.
- **색·재질 바꾸기**: `src/app/theme/tokens.css` (기준은 `docs/DESIGN_STANDARD.md`)
- **AI 지시문 글 바꾸기**: `src/core/prompts/`
- 나머지는 `docs/ARCHITECTURE.md`의 "고칠 곳 찾기" 표를 본다.

## 원본의 새 버전 합치기

보통은 GitHub Actions의 "새 버전 받기"가 한다. `scripts/update.sh`가 원본의 "지난번 받은 버전 → 새 버전" 바뀐 부분만 3-way로 얹고, 받은 원본 버전을 `.github/upstream-version`에 적는다. 원본과 같은 줄을 고쳐 멈췄을 때만 사람 대신 아래처럼 직접 합친다.

```sh
git remote add upstream https://github.com/wintercrushsoda/character-phone-app.git  # 처음 한 번
git fetch upstream
git merge upstream/main          # 처음이라 "unrelated histories"가 나오면 --allow-unrelated-histories 를 붙인다
```

- 충돌이 나면 사람이 고친 부분을 살리는 쪽으로 풀고, 어떻게 풀었는지 알린다.
- `wrangler.jsonc`의 `"name"`은 지금 값 그대로 둔다.
- 합친 뒤 `npm ci && npm run check && npm run build`.
- 다 합쳤으면 `git rev-parse upstream/main > .github/upstream-version` 로 받은 버전을 적어 둔다. 다음 "새 버전 받기"가 여기서부터 이어 받는다.
- `.github/workflows/update.yml`이 원본과 다르면(옛날에 설치한 복사본) 원본 것으로 바꾸자고 사람에게 알린다. 자동 작업 파일이라 "새 버전 받기"로는 바뀌지 않는다.
