import { qrPath, refreshSession } from "@app/devices";
import { useEffect, useMemo } from "react";
import { PC_COPY as C } from "./copy";
import { CopyGlyph, useCopy } from "./parts";

/** 폰이 등록됐는지 이만큼마다 묻는다 */
const POLL_MS = 3000;

/**
 * PC로 처음 열었을 때 (시안 E0, S-04). 아직 기기가 하나도 없으면 폰으로 옮겨 가게 QR을 보인다.
 * 폰에서 등록을 마치면 서버의 기기 수가 늘어, 이 화면은 저절로 설치 비밀번호 화면(E1)으로 넘어간다.
 * (그 PC는 비밀번호나 기기 연결로 따로 등록한다.)
 */
export function SetupPC({ onHere }: { onHere: () => void }) {
  const url = `${location.origin}/`;
  const qr = useMemo(() => qrPath(url), [url]);
  const [copied, copy] = useCopy();

  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void refreshSession();
    }, POLL_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <main className="in-pc">
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="in-pc-body">
        <div className="in-pc-text">
          <h1 className="in-pc-title">
            {C.title[0]}
            <br />
            {C.title[1]}
          </h1>
          <p className="in-pc-lead">{C.lead}</p>
          <ol className="in-pc-steps">
            {C.steps.map((s, i) => (
              <li key={s}>
                <span className="in-pc-num">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <p className="in-pc-wait">
            <span className="in-dot" aria-hidden="true" />
            {C.waiting}
          </p>
          <button type="button" className="in-pc-here tap" onClick={onHere}>
            {C.here}
          </button>
        </div>
        <div className="in-pc-side">
          <div className="in-pc-qr">
            <svg
              role="img"
              aria-label={C.qrAria}
              width="250"
              height="250"
              viewBox={`0 0 ${qr.size} ${qr.size}`}
              shapeRendering="crispEdges"
            >
              <path d={qr.d} fill="#16161B" />
            </svg>
          </div>
          <div className="in-pc-address">
            <span className="in-pc-address-label">{C.direct}</span>
            <span className="in-pc-address-url">{location.host}</span>
            <button
              type="button"
              className="in-pill in-pill--sm glass-button tap"
              aria-label={C.copyAria}
              onClick={() => copy(url)}
            >
              <CopyGlyph />
              {copied ? C.copied : C.copy}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
