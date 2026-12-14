/**
 * 서버와 웹소켓 하나를 열어 두고, 다른 기기가 바꾸면 바로 알림(바뀐 번호)을 받는다.
 * 끊기면 점점 길게 기다렸다가(최대 30초) 다시 연결한다. 30초마다 "ping"으로 연결을 살려 둔다.
 */
export function connectLive({
  onSeq,
  onSignedOut,
  onOpen,
}: {
  onSeq: (seq: number) => void;
  onSignedOut: () => void;
  onOpen: () => void;
}): { stop: () => void; poke: () => void } {
  let ws: WebSocket | null = null;
  let stopped = false;
  let wait = 1000;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let ping: ReturnType<typeof setInterval> | undefined;

  const open = () => {
    if (stopped || ws) return;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    let sock: WebSocket;
    try {
      sock = new WebSocket(`${proto}://${location.host}/api/sync/live`);
    } catch {
      return later();
    }
    ws = sock;
    sock.onopen = () => {
      wait = 1000;
      onOpen();
      ping = setInterval(() => sock.readyState === WebSocket.OPEN && sock.send("ping"), 30_000);
    };
    sock.onmessage = (e) => {
      if (typeof e.data !== "string" || e.data === "pong") return;
      try {
        const msg = JSON.parse(e.data) as { seq?: unknown };
        if (typeof msg.seq === "number") onSeq(msg.seq);
      } catch {
        // 모르는 알림은 넘긴다
      }
    };
    sock.onclose = (e) => {
      clearInterval(ping);
      ws = null;
      // 4001: 이 기기를 뺐다. 등록 안 된 기기는 연결 자체가 거절된다(1006)
      if (e.code === 4001) onSignedOut();
      later();
    };
  };

  const later = () => {
    if (stopped) return;
    clearTimeout(retry);
    retry = setTimeout(open, wait);
    wait = Math.min(wait * 2, 30_000);
  };

  open();
  return {
    stop() {
      stopped = true;
      clearTimeout(retry);
      clearInterval(ping);
      ws?.close();
    },
    /** 화면으로 돌아왔을 때: 끊겨 있으면 바로 다시 연결 */
    poke() {
      if (!ws && !stopped) {
        wait = 1000;
        clearTimeout(retry);
        open();
      }
    },
  };
}
