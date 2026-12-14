# core/wallpaper — 배경 고르기 (P-07)

- 하는 일: 기본 배경 3가지 모양(물방울·그러데이션·단색) × 폰 색 묶음 6개를 정하고, 폰에 저장한 배경 설정(`Phone.wallpaper`)을 화면이 바로 쓰는 값(`wallpaperOf`)으로 채운다. 잠금·홈·바깥 배경과 바깥 흐림(0~100% → 0~80px). 예전 폰은 지금 배경 그대로.
- 내 사진 배경(K3): `photo:<번호>` + 맞춘 자리(`lockFit`·`homeFit`, `fitOf`·`fitStyle`·`dragFit`). 결정 0024.
- 안 하는 일: 화면 그리기(`app/shell/Wallpaper`), 사진 저장(`app/photos`).
