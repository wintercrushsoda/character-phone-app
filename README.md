# 캐릭터 폰

내가 만든 캐릭터들이 사는 "두 번째 휴대폰". 나와 캐릭터를 짝지어 폰에 담고, 메신저처럼 대화하는 웹앱이에요.
서버는 내 Cloudflare 계정에 올라가서, 대화와 AI 키는 나만 가져요.

## 바로 써 보기 (1분)

설치 없이 [wintercrushsoda.github.io/character-phone-app](https://wintercrushsoda.github.io/character-phone-app/)을 열면 돼요. AI 키만 있으면 바로 대화할 수 있어요.

- 대화·설정은 **이 브라우저에만** 저장돼요. 브라우저 데이터를 지우면 사라지니 설정 → 백업으로 자주 내려받아 두세요.
- 앱을 닫아 두면 캐릭터가 먼저 톡을 보내지 않아요. 알림과 여러 기기 쓰기는 아래 "내 서버"에서 돼요.
- 내 서버로 옮길 때는 바로 쓰기에서 받은 백업 파일을 내 서버에서 불러오면 돼요.

## 내 서버 설치 (5~8분)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/wintercrushsoda/character-phone-app)

준비물: **Cloudflare 계정**과 **GitHub 계정** (둘 다 무료). 버튼이 내 GitHub에 이 앱의 복사본을 만들고, 거기서 Cloudflare로 올려요.

1. 위 버튼을 눌러 Cloudflare에 로그인해요.
2. GitHub 계정을 연결해요. (처음 한 번)
3. 이름은 그대로 두어도 돼요. **INSTALL_PASSWORD**(설치 비밀번호)에 앞으로 쓸 비밀번호를 넣어요. 따로 적어 두세요.
4. **Create and deploy**를 누르고, 끝나면 나오는 주소(`…workers.dev`)를 폰에서 열어요.
5. 앱 첫 화면에서 3번에 넣은 설치 비밀번호를 넣어 첫 기기를 등록해요.

비밀번호를 잊었으면: Cloudflare 대시보드 → Workers & Pages → 내 앱 → Settings → Variables and Secrets에서 `INSTALL_PASSWORD`를 새 값으로 바꾸면 돼요.

## 새 버전 받기

1. GitHub의 내 저장소(버튼이 만든 복사본)를 열어요.
2. 위쪽 **Actions** → 왼쪽 **새 버전 받기** → **Run workflow**를 눌러요.
3. 몇 분 뒤 Cloudflare가 저절로 다시 배포해요.

**그대로 남는 것**

- 폰·페어·대화·사진, AI 키, 배경·테마 같은 앱 안 설정 (코드 밖에 저장돼 있어요)
- Cloudflare에 넣은 설치 비밀번호와 앱 이름(Worker 이름)
- 내가 직접 고친 코드와 `src/custom-apps`에 만든 내 앱

**새것으로 바뀌는 것**

- 원본이 새로 바꾼 부분만 바뀌어요.

원본과 내가 **같은 줄**을 고쳤으면, 새 버전 받기는 아무것도 바꾸지 않고 빨간 ✕로 멈춰요. 그때는 AI 코딩 도구에게 "원본 새 버전을 합쳐 줘"라고 부탁하세요. ([MAKE-WITH-AI.md](MAKE-WITH-AI.md))

## 다른 곳 대화 가져오기 (티팟 등)

다른 AI 채팅 사이트에서 나눈 대화를 넣으면, AI가 읽고 페어의 관계·이야기 초안을 만들어 줘요.

1. **추출기 설치 (처음 한 번)**: 이 저장소를 내려받아(초록 **Code** → **Download ZIP**) 압축을 풀어요. 크롬 주소창에 `chrome://extensions`를 입력하고 오른쪽 위 **개발자 모드**를 켠 뒤, **압축해제된 확장 프로그램을 로드합니다**를 눌러 `tools/text-extraction` 폴더를 골라요. 이 폴더는 옮기거나 지우면 안 돼요.
2. **대화를 .txt로 저장**: 티팟 대화방을 열고 확장 아이콘 → **이 대화방 추출하기**를 누르면 다운로드 폴더에 txt가 저장돼요.
3. **앱에 넣기**: 캐릭터 폰에서 페어 편집 → **다른 곳 대화 가져오기**를 눌러 그 txt를 골라요. 장기기억 요약이나 대화를 붙여넣어도 돼요.
4. **내 AI 키가 필요해요**: 대화를 읽고 정리하는 AI 비용은 내 키로 나가요. 넣기 전에 예상 비용을 보여 줘요.

추출기는 [e-e1ght/text-extraction](https://github.com/e-e1ght/text-extraction)의 티팟 부분 수정본이에요. **개인 백업 용도로만 쓰세요.** 각 사이트의 공식 기능이 아니라서 사이트가 바뀌면 갑자기 안 될 수 있어요. 사용 책임은 본인에게 있으니 각 사이트의 이용 약관을 확인하세요.

## AI와 함께 고쳐 보기

코드를 몰라도 AI 코딩 도구에게 말로 부탁해 내 복사본을 고칠 수 있어요. [MAKE-WITH-AI.md](MAKE-WITH-AI.md)를 보세요.

## 비용

서버(Cloudflare)와 AI 요금은 각자 자기 계정으로 내요. Cloudflare는 무료 요금제로 시작할 수 있어요.
