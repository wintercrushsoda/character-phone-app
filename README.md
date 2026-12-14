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
3. 몇 분 뒤 Cloudflare가 저절로 다시 배포해요. 폰·대화·사진은 그대로예요.

복사본의 코드를 직접 고쳤다면 새 버전 받기가 그 내용을 덮어써요.

## AI와 함께 고쳐 보기

코드를 몰라도 AI 코딩 도구에게 말로 부탁해 내 복사본을 고칠 수 있어요. [MAKE-WITH-AI.md](MAKE-WITH-AI.md)를 보세요.

## 비용

서버(Cloudflare)와 AI 요금은 각자 자기 계정으로 내요. Cloudflare는 무료 요금제로 시작할 수 있어요.
