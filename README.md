# 캐릭터 폰

내가 만든 캐릭터들이 사는 "두 번째 휴대폰". 나와 캐릭터를 짝지어 폰에 담고, 메신저처럼 대화하는 웹앱이에요.
서버는 내 Cloudflare 계정에 올라가서, 대화와 AI 키는 나만 가져요.

## 설치 (5~8분)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/wintercrushsoda/character-phone-app)

준비물: **Cloudflare 계정**과 **GitHub 계정** (둘 다 무료). 버튼이 내 GitHub에 이 앱의 복사본을 만들고, 거기서 Cloudflare로 올려요.

1. 위 버튼을 눌러 Cloudflare에 로그인해요.
2. GitHub 계정을 연결해요. (처음 한 번)
3. 이름은 그대로 두어도 돼요. **INSTALL_PASSWORD**(설치 비밀번호)는 비워 두면 앱 첫 화면에서 정해요.
4. **Create and deploy**를 누르고, 끝나면 나오는 주소(`…workers.dev`)를 폰에서 열어요.
5. 앱 첫 화면에서 설치 비밀번호를 정해요. **배포가 끝난 뒤 30분 안**에 해야 해요.

30분이 지났거나 비밀번호를 잊었으면: Cloudflare 대시보드 → Workers & Pages → 내 앱 → Settings → Variables and Secrets에 `INSTALL_PASSWORD`를 넣으면 그 값으로 들어갈 수 있어요.

## 새 버전 받기

1. GitHub의 내 저장소(버튼이 만든 복사본)를 열어요.
2. 위쪽 **Actions** → 왼쪽 **새 버전 받기** → **Run workflow**를 눌러요.
3. 몇 분 뒤 Cloudflare가 저절로 다시 배포해요. 폰·대화·사진은 그대로예요.

복사본의 코드를 직접 고쳤다면 새 버전 받기가 그 내용을 덮어써요.

## 비용

서버(Cloudflare)와 AI 요금은 각자 자기 계정으로 내요. Cloudflare는 무료 요금제로 시작할 수 있어요.
