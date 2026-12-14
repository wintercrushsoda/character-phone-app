import { StatusBar } from "@app/shell";
import { chime, readySound, useToast } from "@app/ui";
import {
  formatStopwatch,
  formatTimer,
  handAngles,
  STOPWATCH_START,
  type Stopwatch,
  stopwatchTime,
  TIMER_CHOICES,
  type Timer,
  timerLeft,
  timerStart,
} from "@core/clock";
import { formatLongDate } from "@core/summary";
import { useEffect, useState } from "react";
import "./clock.css";

type Tab = "clock" | "watch" | "timer";
const TABS: [Tab, string][] = [
  ["clock", "시계"],
  ["watch", "스톱워치"],
  ["timer", "타이머"],
];

/**
 * 앱을 닫았다 열어도 스톱워치·타이머가 이어지도록 화면 밖에 둔다.
 * 시작 시각만 적어 두니 닫혀 있는 동안에도 시간은 맞다. 새로고침하면 처음부터.
 */
const memory: {
  tab: Tab;
  watch: Stopwatch;
  timer: Timer;
  /** 타이머 끝 알림 예약 */
  alarm: number | null;
  /** 안내 띄우기 (앱이 닫혀 있어도 쓸 수 있게 마지막 것을 들고 있는다) */
  toast: ((text: string) => void) | null;
  /** 열려 있는 시계 화면에 "타이머가 바뀌었어요" 알리기 */
  redraw: (() => void) | null;
} = {
  tab: "clock",
  watch: STOPWATCH_START,
  timer: timerStart(3),
  alarm: null,
  toast: null,
  redraw: null,
};

/** 타이머가 끝났을 때: 처음 길이로 돌리고, 짧게 두 번 울리고, 안내를 띄운다 */
function ring() {
  memory.alarm = null;
  memory.timer = { ...memory.timer, left: memory.timer.length, endsAt: null };
  chime(2);
  memory.toast?.("타이머가 끝났어요");
  memory.redraw?.();
}

/** 타이머를 바꿀 때마다 끝 알림을 다시 예약한다. 시계 앱을 닫아도 울린다 */
function arm(t: Timer) {
  if (memory.alarm !== null) window.clearTimeout(memory.alarm);
  memory.alarm = t.endsAt === null ? null : window.setTimeout(ring, t.endsAt - Date.now());
}

/** 원 둘레 (타이머 고리, 반지름 115) */
const RING = 2 * Math.PI * 115;

/** 시계 (X-05, 시안 X4): 시계 · 스톱워치 · 타이머를 위 알약 고르개로 바꾼다 */
export function ClockApp({ battery }: { battery: number | null }) {
  const toast = useToast();
  const [tab, setTabState] = useState<Tab>(memory.tab);
  const [watch, setWatchState] = useState<Stopwatch>(memory.watch);
  const [timer, setTimerState] = useState<Timer>(memory.timer);
  const [now, setNow] = useState(() => Date.now());

  const setTab = (t: Tab) => {
    memory.tab = t;
    setTabState(t);
  };
  const setWatch = (w: Stopwatch) => {
    memory.watch = w;
    setWatchState(w);
  };
  const setTimer = (t: Timer) => {
    memory.timer = t;
    arm(t);
    setTimerState(t);
  };
  memory.toast = toast;
  useEffect(() => {
    memory.redraw = () => setTimerState(memory.timer);
    return () => {
      memory.redraw = null;
    };
  }, []);

  // 스톱워치가 돌 때는 1/20초마다, 그 밖에는 0.25초마다 다시 그린다
  const fast = tab === "watch" && watch.since !== null;
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), fast ? 50 : 250);
    return () => window.clearInterval(id);
  }, [fast]);

  // 끝나는 순간은 ring()이 맡는다. 여기서는 남은 시간만 그린다
  const left = timerLeft(timer, now);

  const a = handAngles(now);
  const d = new Date(now);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const sec = String(d.getSeconds()).padStart(2, "0");
  const clockLabel = `지금 ${d.getHours()}시 ${d.getMinutes()}분`;

  const swMs = stopwatchTime(watch, now);
  const swRun = watch.since !== null;
  const tmRun = timer.endsAt !== null;
  const tmIdle = !tmRun && timer.left === timer.length;

  return (
    <div className="clk">
      <StatusBar now={now} battery={battery} />
      <div className="clk-body">
        <div className="clk-tabs" role="tablist" aria-label="시계 보기">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="clk-tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "clock" && (
          <div className="clk-view clk-clock" role="tabpanel" aria-label="시계">
            <span className="clk-date">{formatLongDate(now)}</span>
            <span className="clk-digital num" role="timer" aria-label={clockLabel}>
              <span className="clk-hm">{hm}</span>
              <span className="clk-sec">{sec}</span>
            </span>
            <span className="clk-face glass-widget" role="img" aria-label={clockLabel}>
              <svg aria-hidden="true" width="220" height="220" viewBox="0 0 220 220">
                {Array.from({ length: 12 }, (_, i) => (
                  <line
                    // biome-ignore lint/suspicious/noArrayIndexKey: 눈금 12개는 순서가 바뀌지 않는다
                    key={i}
                    x1="110"
                    y1={i % 3 === 0 ? 34 : 28}
                    x2="110"
                    y2="20"
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth={i % 3 === 0 ? 3 : 2}
                    strokeLinecap="round"
                    transform={`rotate(${i * 30} 110 110)`}
                  />
                ))}
                <line
                  x1="110"
                  y1="110"
                  x2="110"
                  y2="62"
                  className="clk-hand"
                  strokeWidth="5"
                  transform={`rotate(${a.hour} 110 110)`}
                />
                <line
                  x1="110"
                  y1="110"
                  x2="110"
                  y2="38"
                  className="clk-hand"
                  strokeWidth="3.5"
                  transform={`rotate(${a.minute} 110 110)`}
                />
                <line
                  x1="110"
                  y1="128"
                  x2="110"
                  y2="30"
                  className="clk-hand-sec"
                  strokeWidth="1.6"
                  transform={`rotate(${a.second} 110 110)`}
                />
                <circle cx="110" cy="110" r="5" className="clk-pin" />
              </svg>
            </span>
          </div>
        )}

        {tab === "watch" && (
          <div className="clk-view clk-watch" role="tabpanel" aria-label="스톱워치">
            <span
              className="clk-sw num"
              role="timer"
              aria-label={`스톱워치 ${formatStopwatch(swMs)}`}
            >
              {formatStopwatch(swMs)}
            </span>
            <div className="clk-btns">
              <button
                type="button"
                className="clk-round glass-button tap"
                data-dim={(!swRun && swMs === 0) || undefined}
                onClick={() =>
                  swRun
                    ? setWatch({ ...watch, laps: [swMs, ...watch.laps] })
                    : setWatch(STOPWATCH_START)
                }
              >
                {swRun ? "랩" : "초기화"}
              </button>
              <button
                type="button"
                className="clk-round tap"
                data-tone={swRun ? "stop" : "go"}
                onClick={() =>
                  swRun
                    ? setWatch({ ...watch, base: swMs, since: null })
                    : setWatch({ ...watch, since: Date.now() })
                }
              >
                {swRun ? "멈춤" : "시작"}
              </button>
            </div>
            {watch.laps.length > 0 && (
              <div className="clk-laps-wrap">
                <ol className="clk-laps glass-widget">
                  {watch.laps.map((t, i) => (
                    <li
                      // biome-ignore lint/suspicious/noArrayIndexKey: 랩 번호는 그 랩에 붙은 채 바뀌지 않는다
                      key={watch.laps.length - i}
                      className="num"
                      data-new={i === 0 || undefined}
                    >
                      <span>랩 {watch.laps.length - i}</span>
                      <span>{formatStopwatch(t)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        {tab === "timer" && (
          <div className="clk-view clk-timer" role="tabpanel" aria-label="타이머">
            <span
              className="clk-ring"
              role="timer"
              aria-label={`타이머 ${Math.floor(left / 60)}분 ${left % 60}초 남음`}
            >
              <svg aria-hidden="true" width="250" height="250" viewBox="0 0 250 250">
                <circle cx="125" cy="125" r="115" className="clk-ring-bg" strokeWidth="7" />
                <circle
                  cx="125"
                  cy="125"
                  r="115"
                  className="clk-ring-fg"
                  strokeWidth="7"
                  strokeDasharray={`${(RING * (timer.length ? left / timer.length : 0)).toFixed(1)} ${RING.toFixed(1)}`}
                />
              </svg>
              <span className="clk-tm num">{formatTimer(left)}</span>
            </span>
            <fieldset className="clk-chips" aria-label="시간 고르기" disabled={!tmIdle}>
              {TIMER_CHOICES.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="clk-chip tap"
                  aria-pressed={timer.length === n * 60}
                  onClick={() => setTimer(timerStart(n))}
                >
                  {n}분
                </button>
              ))}
            </fieldset>
            <div className="clk-btns">
              <button
                type="button"
                className="clk-round glass-button tap"
                onClick={() => setTimer({ ...timer, left: timer.length, endsAt: null })}
              >
                취소
              </button>
              <button
                type="button"
                className="clk-round tap"
                data-tone={tmRun ? "stop" : "go"}
                onClick={() => {
                  if (tmRun) return setTimer({ ...timer, left, endsAt: null });
                  readySound();
                  setTimer({ ...timer, endsAt: Date.now() + timer.left * 1000 });
                }}
              >
                {tmRun ? "멈춤" : tmIdle ? "시작" : "계속"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
