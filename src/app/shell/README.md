# app/shell — 폰 틀

- 하는 일: 폰 안 화면의 공통 틀. 배경화면, 상태바, 잠금화면 ↔ 홈 화면 전환과 홈 바, 자동 잠금(시간은 `autoLock.ts`).
- 안 하는 일: 잠금화면·홈 화면의 내용. 그건 `app/screens`의 `lock/`, `home/`.
- 관련: 폰 관리 화면의 썸네일도 `Wallpaper`를 같이 쓴다. `Wallpaper`는 `look`(물방울·그러데이션·단색)을 받고, `PhoneFrame`의 `looks`로 잠금화면과 홈 화면 배경을 따로 줄 수 있다.
- `PhoneFrame`의 `banner`: 맨 위에 뜨는 알림 자리 (새 메시지 배너, `screens/banner`). 잠금이 풀려 있을 때만 보인다.
- 자동 잠금 시간은 `PhoneFrame`의 `idleLockMs`로 받는다 (폰 설정에서 고름, `null` = 안 함). 다른 앱에 다녀온 1분은 그대로.
- 화면 넘기기 (시안 M3): 잠금 풀기 420ms, 앱은 누른 아이콘 자리에서 커지고(420ms) 그 자리로 줄어든다(360ms). 닫히는 화면·창을 움직임이 끝날 때까지 남겨 두는 `usePresence`·`Presence`도 여기 있다.
