# screens/banner — 새 메시지 배너 (P-08, 시안 P1)

- 하는 일: 대화방 밖에 있을 때 답장이 오면 위에서 내려오는 카드와 "띵" 소리. 누르면 그 대화방, 위로 밀면 치움, 5초 뒤 저절로 사라짐.
- 안 하는 일: 답장 받기(메신저 `useChat`이 나간 뒤에도 받고 `onArrival`로 알려 준다), 잠금화면 알림(`lock/`).
- 고치는 곳: 시간·밀기 거리 `NewMessageBanner.tsx` 위쪽 숫자, 모양 `banner.css`, 소리 `app/ui/sound.ts`.
