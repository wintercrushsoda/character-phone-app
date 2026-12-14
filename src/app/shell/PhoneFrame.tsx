import { backInApp } from "@app/state";
import { phoneColorVars } from "@app/theme";
import type { PhoneColors } from "@core/types";
import type { WallLook } from "@core/wallpaper";
import { type CSSProperties, Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { IDLE_LOCK_MS } from "./autoLock";
import { useExitHint, useHomebarSwipe } from "./homebarSwipe";
import { useAutoLock } from "./useAutoLock";
import { reduced, usePresence } from "./usePresence";
import { Wallpaper } from "./Wallpaper";

const H = 844;
/** 왼쪽 가장자리 밀기를 받는 폭 */
const EDGE_PX = 20;
export type Mode = "lock" | "pad" | "home";

/**
 * 폰 안 화면의 틀. 잠금화면을 위로 밀면 홈 화면(암호가 있으면 암호 화면)이 떠오르고,
 * 홈 바를 누르면 다시 잠긴다. 홈 바를 위로 밀면 앱 화면은 홈으로, 홈 화면은 폰 목록으로 나간다 (시안 R1). 한동안 안 만지면 저절로 잠긴다(autoLock.ts). 잠금화면을 끌어올린 만큼 다음 화면이 따라 나타난다.
 */
export function PhoneFrame({
  colors,
  lock,
  pad,
  home,
  overlay,
  onOverlayHome,
  banner,
  looks,
  idleLockMs = IDLE_LOCK_MS,
  theme,
  onExit,
  arrive = false,
  start = "lock",
}: {
  /** 폰 안 색 (홈 배경의 색 묶음). 포인트 색 soft도 여기서 */
  colors: PhoneColors;
  /** 꾸미기에서 고른 잠금·홈 배경 (P-07). 없으면 폰 색 물방울 */
  looks?: { lock: WallLook; home: WallLook };
  /** 잠금화면. unlock을 부르면 다음 화면으로 */
  lock: (unlock: () => void) => ReactNode;
  /** 잠금 암호 화면. 없으면 바로 홈. done = 맞음, cancel = 잠금화면으로, active = 지금 보이는지 */
  pad?: (done: () => void, cancel: () => void, active: boolean) => ReactNode;
  home: ReactNode;
  /** 홈 위에 뜨는 앱 화면 (메신저, 암호 정하기 …) */
  overlay?: ReactNode;
  /** 앱 화면의 홈 바를 누르면 (앱을 닫고 홈으로) */
  onOverlayHome?: () => void;
  /** 맨 위에 뜨는 알림 (새 메시지 배너 P-08). 잠금이 풀려 있을 때만 보인다 */
  banner?: ReactNode;
  /** 안 만진 채 이만큼 지나면 잠근다 (폰 설정의 자동 잠금). null = 안 함 */
  idleLockMs?: number | null;
  /** 폰 테마 (시안 M1): CSS 변수(core/themes의 themeVars)와 아이콘 바탕 */
  theme?: { vars: Record<string, string>; iconFill: string };
  /** 폰 목록으로 나가기: 홈 화면에서 홈 바를 위로 밀거나, 앱이 없을 때 Esc (시안 R1·R2) */
  onExit?: () => void;
  /**
   * 처음 보일 화면 (core/phoneSettings entryMode). 폰 밖 메뉴에서 앱을 열려고 왔거나
   * 폰 밖 화면에 잠깐 다녀왔으면 잠금화면을 건너뛴다. 처음 값만 쓴다
   */
  start?: Mode;
  /** 목록에서 카드를 눌러 막 들어왔다: 배경화면·시계·알림이 제자리로 내려앉는다 (시안 M4) */
  arrive?: boolean;
}) {
  const [mode, setMode] = useState<Mode>(start);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ startY: 0, lastY: 0, lastT: 0, vy: 0 });
  // 왼쪽 가장자리에서 오른쪽으로 밀면 뒤로 (iOS처럼). 열린 화면이 없으면 아무 일도 없다
  const edge = useRef<{ x: number; y: number; t: number; on: boolean } | null>(null);

  const toLock = () => {
    setMode("lock");
    setDy(0);
    setDragging(false);
  };
  // 잠금이 풀린 동안 오래 안 만지거나 다른 앱에 오래 가 있으면 다시 잠근다 (P-03)
  useAutoLock(mode !== "lock", toLock, idleLockMs);
  // 잠금이 풀려 홈이 나타날 때만 위젯 → 아이콘 → 독이 차례로 떠오른다 (시안 M4). 앱에서 돌아올 땐 안 함
  const [homeRise, setHomeRise] = useState(0);
  useEffect(() => {
    if (!homeRise) return;
    const t = window.setTimeout(() => setHomeRise(0), 800);
    return () => window.clearTimeout(t);
  }, [homeRise]);
  const toHome = () => {
    setMode("home");
    setHomeRise((n) => n + 1);
  };
  // 들어온 순간의 내려앉기는 한 번만 (끝나면 표시를 걷는다)
  const [arriving, setArriving] = useState(arrive);
  useEffect(() => {
    if (!arriving) return;
    const t = window.setTimeout(() => setArriving(false), 1000);
    return () => window.clearTimeout(t);
  }, [arriving]);
  const unlock = () => {
    if (pad) setMode("pad");
    else toHome();
    setDy(0);
    setDragging(false);
  };

  // 잠금화면을 끌어올린 정도 (0~1). 다음 화면(암호 또는 홈)이 이만큼 나타난다
  const pull = mode === "lock" ? Math.min(1, -dy / 420) : 1;
  // 앱 화면: 닫히는 동안(360ms) 남겨 두고, 누른 아이콘 자리로 줄어든다 (시안 M3)
  const appWanted = mode === "home" && !!overlay;
  const [app, appLeaving] = usePresence(appWanted ? overlay : null, 360);
  // 닫히는 중(360ms)에 다시 열어도 닫히던 앱 화면을 이어 쓰지 않고 새로 연다
  const opened = useRef({ was: false, seq: 0 });
  if (appWanted && !opened.current.was) opened.current.seq++;
  opened.current.was = appWanted;
  const appOpen = !!app && !appLeaving;
  const [origin, setOrigin] = useState({ x: "50%", y: "40%" });
  const homeShow = mode === "home" ? 1 : !pad && mode === "lock" ? pull : 0;
  const padShow = mode === "pad" ? 1 : pad && mode === "lock" ? pull : 0;
  const lockOwn =
    !!looks && (looks.lock.kind !== looks.home.kind || looks.lock.colors !== looks.home.colors);
  // 잠금 풀기 420ms(홈은 60ms 늦게), 다시 잠글 땐 300ms. 앱이 열리고 닫힐 때는 앱 시간에 맞춘다
  const unlocking = mode !== "lock";
  const fade = dragging
    ? "none"
    : unlocking
      ? `opacity 240ms ease 60ms, transform ${appOpen || app ? "var(--mo-open)" : "var(--mo-unlock)"} var(--ease) 60ms`
      : "opacity 240ms ease, transform var(--mo-relock) var(--ease)";
  // 움직임 줄이기: 커지기·밀기 없이 투명도만 (180ms)
  const still = reduced();
  const homeScale = still ? 1 : appOpen ? 0.94 : 1.06 - homeShow * 0.06;
  const lockGone = mode !== "lock";

  // 홈 바 위로 밀기: 홈 화면이면 폰 목록으로, 앱 화면이면 홈으로 (누르기는 지금처럼 잠그기·홈)
  const homeSwipe = useHomebarSwipe(() => onExit?.());
  const appSwipe = useHomebarSwipe(() => onOverlayHome?.());
  // "↑ 위로 밀면 폰 목록" 안내: 터치 기기에서 처음 세 번만 (홈 화면이 보일 때 한 번으로 센다)
  const atHome = mode === "home" && !app;
  const hint = useExitHint(!!onExit && atHome);
  // Esc = 폰 목록으로. 앱 안·암호 화면에서는 그 화면의 Esc(닫기·취소)가 먼저라 넘어가지 않는다
  const escRef = useRef<() => void>(() => {});
  escRef.current = () => {
    if (onExit && !app && mode !== "pad") onExit();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable='true']")) return;
      escRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className="frame"
      data-arrive={arriving || undefined}
      style={{ ...phoneColorVars(colors), ...theme?.vars } as CSSProperties}
      data-icon-fill={theme?.iconFill}
      onPointerDown={(e) => {
        if (mode === "home") {
          const box = e.currentTarget.getBoundingClientRect();
          edge.current =
            e.clientX - box.left < EDGE_PX
              ? { x: e.clientX, y: e.clientY, t: performance.now(), on: false }
              : null;
          return;
        }
        if (mode !== "lock") return;
        drag.current = { startY: e.clientY, lastY: e.clientY, lastT: performance.now(), vy: 0 };
        setDragging(true);
        setDy(0);
      }}
      onPointerMove={(e) => {
        const ed = edge.current;
        if (ed && !ed.on) {
          const dx = e.clientX - ed.x;
          if (Math.abs(e.clientY - ed.y) > 24) edge.current = null;
          else if (dx > 10) {
            ed.on = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }
        if (!dragging) return;
        const d = drag.current;
        const ry = e.clientY - d.startY;
        const now = performance.now();
        d.vy = (e.clientY - d.lastY) / Math.max(now - d.lastT, 1);
        d.lastY = e.clientY;
        d.lastT = now;
        if (Math.abs(ry) > 6) e.currentTarget.setPointerCapture(e.pointerId);
        // 위로는 손을 그대로 따라오고, 아래로는 거의 안 움직임
        setDy(ry < 0 ? ry : ry * 0.15);
      }}
      onPointerUp={(e) => {
        const ed = edge.current;
        edge.current = null;
        if (ed?.on) {
          const dx = e.clientX - ed.x;
          const v = dx / Math.max(performance.now() - ed.t, 1);
          if (dx > 80 || v > 0.5) backInApp();
          return;
        }
        if (!dragging) return;
        if (dy < -140 || (drag.current.vy < -0.5 && dy < -20)) unlock();
        else {
          setDy(0);
          setDragging(false);
        }
      }}
      onPointerCancel={() => {
        edge.current = null;
        setDy(0);
        setDragging(false);
      }}
    >
      <Wallpaper look={looks?.home} />
      <div
        className="frame-dim"
        style={{ opacity: homeShow, transition: fade }}
        aria-hidden="true"
      />

      <div
        className="frame-layer frame-home scheme-dark"
        data-rise={homeRise > 0 || undefined}
        inert={mode !== "home" || appOpen}
        style={{
          opacity: appOpen ? 0.55 : homeShow,
          transform: `scale(${homeScale})`,
          transition: app
            ? `opacity var(--mo-fade) ease, transform ${appLeaving ? "var(--mo-close)" : "var(--mo-open)"} var(--ease)`
            : fade,
        }}
        onClickCapture={(e) => {
          // 누른 아이콘 가운데 = 앱이 커져 나오는 기준점 (화면 크기에 대한 %)
          const btn = (e.target as HTMLElement).closest("button");
          const box = e.currentTarget.getBoundingClientRect();
          if (!btn || !box.width) return;
          const r = btn.getBoundingClientRect();
          setOrigin({
            x: `${(((r.left + r.width / 2 - box.left) / box.width) * 100).toFixed(2)}%`,
            y: `${(((r.top + r.height / 2 - box.top) / box.height) * 100).toFixed(2)}%`,
          });
        }}
      >
        {home}
        {onExit && (
          <p className="exit-hint glass-dark" data-show={hint || undefined} aria-hidden="true">
            ↑ 위로 밀면 폰 목록
          </p>
        )}
        <button
          type="button"
          className="homebar"
          aria-label="잠금화면으로 (위로 밀면 폰 목록)"
          {...homeSwipe.handlers}
          style={homeSwipe.style}
          onClick={() => {
            if (!homeSwipe.consumeSwipe()) toLock();
          }}
        >
          <span />
        </button>
      </div>

      {/* 앱 화면은 홈을 가리고 배경화면 위에 바로 뜬다 */}
      {app ? (
        <div
          className="frame-layer frame-app"
          data-leaving={appLeaving || undefined}
          inert={appLeaving}
          style={{ "--ox": origin.x, "--oy": origin.y } as CSSProperties}
        >
          <Wallpaper look={looks?.home} />
          <Fragment key={opened.current.seq}>{app}</Fragment>
          {onOverlayHome && (
            <button
              type="button"
              className="homebar"
              aria-label="홈 화면으로"
              {...appSwipe.handlers}
              style={appSwipe.style}
              onClick={() => {
                if (!appSwipe.consumeSwipe()) onOverlayHome();
              }}
            >
              <span />
            </button>
          )}
        </div>
      ) : null}

      {pad && (
        <div
          className="frame-layer"
          inert={mode !== "pad"}
          style={{ opacity: padShow, transition: dragging ? "none" : "opacity 320ms ease" }}
        >
          {pad(toHome, toLock, mode === "pad")}
        </div>
      )}

      <div
        className="frame-layer frame-lock scheme-dark"
        data-unlocked={mode !== "lock" || undefined}
        inert={mode !== "lock"}
        style={{
          transform: `translateY(${!lockGone ? dy : still ? 0 : -H}px)`,
          opacity: !lockGone ? 1 - pull * 0.9 : 0,
          // 움직임 줄이기에서는 제자리에서 사라지고, 다 사라지면 손이 닿지 않게 숨긴다
          visibility: still && lockGone ? "hidden" : undefined,
          transition: dragging
            ? "none"
            : still
              ? `opacity var(--mo-reduced) ease, visibility 0s linear ${lockGone ? "var(--mo-reduced)" : "0s"}`
              : unlocking
                ? "transform var(--mo-unlock-spring) var(--ease-spring), opacity var(--mo-fade) ease"
                : "transform var(--mo-relock) var(--ease), opacity var(--mo-fade) ease",
          // 잠금 배경 색 묶음을 깔더라도 고른 포인트 색은 그대로
          ...(lockOwn && looks ? { ...phoneColorVars(looks.lock.colors), ...theme?.vars } : {}),
        }}
      >
        {/* 잠금 배경이 홈과 다르면 잠금화면이 자기 배경을 들고 함께 밀려 올라간다 */}
        {lockOwn && <Wallpaper look={looks?.lock} />}
        {lock(unlock)}
      </div>

      {/* 잠금화면에는 따로 알림 카드가 있어서, 배너는 잠금이 풀렸을 때만 */}
      {banner && <div hidden={mode !== "home"}>{banner}</div>}
    </div>
  );
}
