# app/screens — 화면

- 하는 일: 주소 하나에 해당하는 화면들. 폴더 하나 = 화면 하나 (`phones/` 폰 관리, `lock/` 잠금화면, `passcode/` 잠금 암호, `home/` 홈 화면, `messenger/` 메신저, `profiles/` 캐릭터·나·페어 만들기와 편집, `settings/` AI 설정, `phoneSettings/` 폰 안 폰 설정 앱).
- 안 하는 일: 여러 화면이 같이 쓰는 부품(`app/ui`), 폰 틀(`app/shell`).
- 관련: 어떤 주소에 어떤 화면을 띄울지는 `app/routes.tsx`.
