/**
 * 짧은 알림음 (P-08 새 메시지, 시계 타이머). 소리 파일 없이 브라우저가 직접 만든다.
 * 브라우저는 사람이 누른 순간에만 소리를 켜게 해서, 누를 때 readySound()로 미리 준비해 둔다.
 * 소리를 못 내는 곳에서는 조용히 넘어간다.
 */
let ctx: AudioContext | null = null;

/** 사람이 누른 순간(보내기·시작)에 부른다 */
export function readySound() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

/** 부드러운 "띵". times만큼 0.32초 간격으로 */
export function chime(times = 1) {
  if (ctx?.state !== "running") return;
  try {
    for (let i = 0; i < times; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.32;
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    }
  } catch {
    // 소리를 못 내도 화면 알림은 뜬다
  }
}
