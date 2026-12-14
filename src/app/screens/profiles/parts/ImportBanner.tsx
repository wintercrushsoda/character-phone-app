import { openBgJob } from "@app/state";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { COPY } from "../copy";
import { type ImportNotice, onImportNotice, restoreImports } from "./importSession";

const T = COPY.importTalk;
/** 새 메시지 배너와 같이 머무는 시간 (시안 M3) */
const SHOW_MS = 4000;
const DISMISS_PX = 30;

/**
 * 가져오기 끝남·멈춤 알림 (시안 I3·I4). 창을 닫은 채 끝나면 새 메시지 배너 모양으로 한 번 뜬다.
 * 누르면 그 화면으로 가서 결과 초안(끝남)이나 이어 하기(멈춤)를 연다. 알약은 따로 남는다.
 * 앱 맨 바깥에 하나만 둔다. 켜질 때 탭을 닫아 멈춘 가져오기도 되살린다.
 */
export function ImportBanner() {
  const [shown, setShown] = useState<ImportNotice | null>(null);
  const [visible, setVisible] = useState(false);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const y0 = useRef(0);
  const moved = useRef(false);
  const timer = useRef(0);

  useEffect(() => {
    void restoreImports();
    const stop = onImportNotice((n) => {
      setShown(n);
      setVisible(true);
      setDy(0);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setVisible(false), SHOW_MS);
    });
    return () => {
      stop();
      window.clearTimeout(timer.current);
    };
  }, []);

  if (!shown) return null;
  const done = shown.kind === "done";
  const title = done ? T.bgDoneTitle(shown.name) : shown.reason;
  const hint = done ? T.bgDoneHint : T.bgStoppedHint;

  return (
    <div
      className="nb ib"
      role="status"
      aria-live="polite"
      data-show={visible}
      data-drag={dragging || undefined}
      style={visible ? ({ "--nb-y": `${Math.min(0, dy)}px` } as CSSProperties) : undefined}
    >
      <button
        type="button"
        className="nb-card sb-card ib-card"
        data-kind={shown.kind}
        tabIndex={visible ? 0 : -1}
        aria-label={`${title}. ${hint}`}
        onClick={() => {
          if (moved.current) return;
          setVisible(false);
          openBgJob();
        }}
        onPointerDown={(e) => {
          y0.current = e.clientY;
          moved.current = false;
          window.clearTimeout(timer.current);
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          const d = e.clientY - y0.current;
          if (Math.abs(d) > 6) moved.current = true;
          setDy(d < 0 ? d : d * 0.15);
        }}
        onPointerUp={() => {
          setDragging(false);
          if (dy < -DISMISS_PX) setVisible(false);
          else {
            setDy(0);
            timer.current = window.setTimeout(() => setVisible(false), SHOW_MS);
          }
          window.setTimeout(() => {
            moved.current = false;
          }, 0);
        }}
        onPointerCancel={() => {
          setDragging(false);
          setDy(0);
        }}
      >
        <span className="sb-row">
          <span className="sb-icon ib-icon" aria-hidden="true">
            <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20">
              {done ? <path d="M5.5 10.5l3 3L14.5 7" /> : <path d="M8 6v8M12 6v8" />}
            </svg>
          </span>
          <span className="sb-body">
            <span className="sb-head">
              <span>{T.bgApp}</span>
              <span>{T.bgNow}</span>
            </span>
            <span className="sb-title">{title}</span>
            <span className="sb-text">{hint}</span>
          </span>
        </span>
      </button>
    </div>
  );
}
