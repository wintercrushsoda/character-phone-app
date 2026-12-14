import { useEffect, useRef } from "react";

/**
 * 뒤로 가기 한 줄 세우기.
 * 앱 열기·대화방·아래 창처럼 주소가 바뀌지 않는 화면도 열릴 때 브라우저 기록을 한 칸 쌓는다.
 * 그래서 브라우저·폰 기기의 뒤로 가기(버튼·제스처)를 누르면 사이트를 벗어나지 않고
 * 맨 위 화면부터 하나씩 닫힌다. 화면 안 버튼으로 닫으면 쌓은 칸을 도로 거둔다.
 *
 * 기록 칸에는 { inApp, layer, depth }를 적는다. depth = 그 칸까지 열린 화면 수.
 */

interface Layer {
  id: number;
  close: () => void;
  /** 화면 안에서 이미 닫혔다 (위에 아직 열린 화면이 있어 칸을 못 거둔 것) */
  closed: boolean;
}

interface BackState {
  inApp?: boolean;
  layer?: number;
  depth?: number;
}

const stack: Layer[] = [];
// 새로고침 뒤에도 옛 칸 번호와 겹치지 않게 아무 수에서 시작한다
let nextId = Math.floor(Math.random() * 1e9);
/** 우리가 부른 history.go 때문에 올 popstate 수 (무시한다) */
let ignorePops = 0;
let pendingBack = 0;
let listening = false;
/**
 * history.go는 나중에 끝난다. 끝나기 전에 pushState를 하면 브라우저가 그 되돌리기를 버리거나
 * 엉뚱한 칸으로 가서 기록이 어긋난다. 그래서 되돌리는 동안 새 칸 쌓기는 줄 세워 두었다가 끝나면 한다.
 */
let traversing = false;
let traverseTimer = 0;
const queued: (() => void)[] = [];

function traverseDone() {
  traversing = false;
  window.clearTimeout(traverseTimer);
  while (!traversing && queued.length) queued.shift()?.();
}

const stateOf = () => (history.state ?? {}) as BackState;

function onPop() {
  if (ignorePops > 0) {
    ignorePops--;
    if (ignorePops === 0) traverseDone();
    return;
  }
  const st = stateOf();
  // 이미 닫힌 화면의 칸에 내려앉았으면 한 칸 더 뒤로 (다른 주소로 옮기느라 못 거둔 칸)
  if (st.layer && !stack.some((l) => l.id === st.layer)) {
    history.back();
    return;
  }
  const depth = st.depth ?? 0;
  while (stack.length > depth) {
    const top = stack.pop();
    if (top && !top.closed) top.close();
  }
}

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener("popstate", onPop);
}

/** 화면 안에서 닫힌 칸을 거둔다. 같은 순간 여러 개가 닫혀도 한 번에 */
function flushBack() {
  const n = pendingBack;
  pendingBack = 0;
  if (n <= 0) return;
  ignorePops++;
  traversing = true;
  // popstate가 끝내 안 오는 경우(다른 사이트로 나감 등)에 대비해 잠시 뒤 풀어 준다
  window.clearTimeout(traverseTimer);
  traverseTimer = window.setTimeout(() => {
    ignorePops = 0;
    traverseDone();
  }, 1000);
  history.go(-n);
}

function push(close: () => void): Layer {
  listen();
  const layer: Layer = { id: nextId++, close, closed: false };
  stack.push(layer);
  const st = stateOf();
  history.pushState(
    { ...st, inApp: true, layer: layer.id, depth: stack.length },
    "",
    location.href,
  );
  return layer;
}

function release(layer: Layer) {
  if (!stack.includes(layer)) return; // 뒤로 가기로 이미 닫혔다
  layer.closed = true;
  // 다른 주소로 옮겨 간 뒤라면 칸을 거두지 않는다 (돌아올 때 onPop이 건너뛴다)
  const onTop = stateOf().layer === stack.at(-1)?.id;
  while (stack.at(-1)?.closed) {
    stack.pop();
    if (onTop) pendingBack++;
  }
  if (pendingBack > 0) queueMicrotask(flushBack);
}

/**
 * open인 동안 뒤로 가기 한 칸을 차지한다. 뒤로 가기를 누르면 close가 불린다.
 * 열릴 때만 그려지는 창이면 useBackLayer(true, onClose).
 */
export function useBackLayer(open: boolean, close: () => void) {
  const fn = useRef(close);
  fn.current = close;
  useEffect(() => {
    if (!open) return;
    const layer = push(() => fn.current());
    return () => release(layer);
  }, [open]);
}

/** 화면 안 뒤로 가기 (왼쪽 가장자리 밀기 등): 맨 위 화면이 있으면 그걸 닫는다 */
export function backInApp(): boolean {
  if (!stack.some((l) => !l.closed)) return false;
  history.back();
  return true;
}
