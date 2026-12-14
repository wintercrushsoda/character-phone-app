import { answerJoin, joinStatus, listDevices, qrPath, removeDevice, startJoin } from "@app/devices";
import { useBackLayer } from "@app/state";
import { Icon, useToast } from "@app/ui";
import { type DeviceView, formatJoinCode, type JoinStatusView, joinUrl } from "@core/devices";
import { formatAgo, formatShortDate } from "@core/summary";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DEVICES_COPY as C } from "./copy";
import { DeviceIcon } from "./parts";

/** 새 기기가 요청했는지 묻는 간격 */
const POLL_MS = 2000;

type Sheet =
  | { kind: "qr"; code: string; expiresAt: number }
  | { kind: "ask"; code: string; requester: NonNullable<JoinStatusView["requester"]> }
  | { kind: "remove"; device: DeviceView }
  | null;

/** "iPhone · Safari" → 이름 "iPhone", 브라우저 "Safari" */
const splitName = (name: string) => {
  const [os = name, ...rest] = name.split(" · ");
  return { os, browser: rest.join(" · ") };
};

/**
 * 기기 (시안 E4, D-02). 폰 관리 → 메뉴 → 기기.
 * 연결된 기기 목록, 빼기, 새 기기 연결(QR + 숫자 6자리 + 남은 시간), 새 기기가 요청하면 연결/거절.
 */
export function DevicesScreen({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const now = useSecond();
  const [devices, setDevices] = useState<DeviceView[] | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [fresh, setFresh] = useState("");
  const [busy, setBusy] = useState(false);
  // 브라우저·기기 뒤로 가기 = 열린 창(QR·연결 요청·빼기 확인) 닫기. QR → 연결 요청은 한 칸으로 본다
  useBackLayer(sheet !== null, () => setSheet(null));

  const reload = useCallback(async () => {
    const res = await listDevices();
    // 이 기기를 맨 위에, 나머지는 연결한 순서대로
    if (res.ok)
      setDevices(
        [...res.devices].sort((a, b) => Number(b.me) - Number(a.me) || a.createdAt - b.createdAt),
      );
    else if (devices === null) setDevices([]);
  }, [devices]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 한 번만 불러온다
  useEffect(() => {
    void reload();
  }, []);

  // 숫자를 보여 주는 동안 새 기기가 요청했는지 묻는다
  const qrCode = sheet?.kind === "qr" ? sheet.code : null;
  useEffect(() => {
    if (!qrCode) return;
    let stop = false;
    const tick = async () => {
      const res = await joinStatus(qrCode);
      if (stop) return;
      if (res.ok && res.state === "requested" && res.requester) {
        setSheet({ kind: "ask", code: qrCode, requester: res.requester });
      } else if ((res.ok && res.state === "expired") || (!res.ok && res.error === "code-expired")) {
        setSheet(null);
        toast(C.expired);
      }
    };
    const id = setInterval(tick, POLL_MS);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [qrCode, toast]);

  // 남은 시간이 다 되면 닫는다
  useEffect(() => {
    if (sheet?.kind === "qr" && now >= sheet.expiresAt) {
      setSheet(null);
      toast(C.expired);
    }
  }, [now, sheet, toast]);

  const openQr = async () => {
    if (busy) return;
    setBusy(true);
    const res = await startJoin();
    setBusy(false);
    if (!res.ok) return toast(C.failed);
    setSheet({ kind: "qr", code: res.code, expiresAt: res.expiresAt });
  };

  const answer = async (allow: boolean) => {
    if (sheet?.kind !== "ask" || busy) return;
    setBusy(true);
    const res = await answerJoin(sheet.code, allow);
    setBusy(false);
    setSheet(null);
    if (!res.ok) return toast(C.failed);
    if (!allow) return toast(C.denied);
    toast(C.allowed(splitName(sheet.requester.name).os));
    if (res.device) setFresh(res.device.id);
    await reload();
  };

  const remove = async () => {
    if (sheet?.kind !== "remove" || busy) return;
    const { device } = sheet;
    setBusy(true);
    const res = await removeDevice(device.id);
    setBusy(false);
    setSheet(null);
    if (!res.ok) return toast(C.failed);
    toast(C.removed(splitName(device.name).os));
    setDevices((list) => list?.filter((d) => d.id !== device.id) ?? null);
  };

  const firstId = useMemo(
    () =>
      devices?.reduce<DeviceView | null>((a, d) => (!a || d.createdAt < a.createdAt ? d : a), null)
        ?.id,
    [devices],
  );

  const sub = (d: DeviceView) => {
    const { browser } = splitName(d.name);
    const parts = [browser];
    if (d.id === firstId) parts.push(C.firstDevice);
    if (d.me) parts.push(formatShortDate(d.createdAt));
    else parts.push(d.id === fresh ? C.justNow : formatAgo(d.lastSeenAt, now));
    return parts.filter(Boolean).join(" · ");
  };

  const left = sheet?.kind === "qr" ? Math.max(0, Math.ceil((sheet.expiresAt - now) / 1000)) : 0;
  const leftText = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <main className="st dv">
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="st-inner dv-inner">
          <header className="st-head dv-head">
            <button
              type="button"
              className="st-back glass-button tap"
              aria-label={C.back}
              onClick={onBack}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
            <span className="dv-head-title">{C.title}</span>
            <span aria-hidden="true" className="dv-head-gap" />
          </header>
          <h1 className="st-title">{C.title}</h1>
          <p className="st-lead">{C.lead}</p>

          <ul className="dv-list st-glass" aria-busy={devices === null}>
            {devices?.map((d) => {
              const { os } = splitName(d.name);
              return (
                <li key={d.id} className="dv-row" data-fresh={d.id === fresh}>
                  <DeviceIcon kind={d.kind} className="dv-row-icon" />
                  <span className="dv-row-text">
                    <span className="dv-row-top">
                      <span className="dv-row-name">{os}</span>
                      {d.me && <span className="dv-badge">{C.thisDevice}</span>}
                    </span>
                    <span className="dv-row-sub">{sub(d)}</span>
                  </span>
                  {!d.me && (
                    <button
                      type="button"
                      className="dv-remove tap"
                      aria-label={C.removeAria(os)}
                      onClick={() => setSheet({ kind: "remove", device: d })}
                    >
                      <span aria-hidden="true" className="dv-remove-dot">
                        <span />
                      </span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="dv-note">{C.note}</p>

          <div className="dv-fab-wrap">
            <button type="button" className="dv-fab tap" aria-busy={busy} onClick={openQr}>
              <Icon name="plus" size={18} stroke={2} />
              {C.add}
            </button>
          </div>
        </div>
      </div>

      {sheet && (
        <button
          type="button"
          className="dv-scrim"
          aria-label={C.close}
          onClick={() => setSheet(null)}
        />
      )}
      {sheet?.kind === "qr" && (
        <QrSheet code={sheet.code} left={leftText} onClose={() => setSheet(null)} />
      )}
      {sheet?.kind === "ask" && (
        <div
          className="dv-sheet dv-sheet--center"
          role="dialog"
          aria-modal="true"
          aria-label={C.askTitle(splitName(sheet.requester.name).os)}
        >
          <DeviceIcon kind={sheet.requester.kind} className="dv-ask-icon" size={26} />
          <h2 className="dv-sheet-title dv-ask-title">
            {C.askTitle(splitName(sheet.requester.name).os)}
          </h2>
          <p className="dv-sheet-body">
            {C.askBody(sheet.requester.name, formatJoinCode(sheet.code))}
          </p>
          <div className="dv-two">
            <button type="button" className="dv-soft tap" onClick={() => answer(false)}>
              {C.deny}
            </button>
            <button type="button" className="dv-solid tap" onClick={() => answer(true)}>
              {C.allow}
            </button>
          </div>
        </div>
      )}
      {sheet?.kind === "remove" && (
        <div
          className="dv-sheet dv-sheet--center"
          role="dialog"
          aria-modal="true"
          aria-label={C.removeTitle(splitName(sheet.device.name).os)}
        >
          <h2 className="dv-sheet-title">{C.removeTitle(splitName(sheet.device.name).os)}</h2>
          <p className="dv-sheet-body">{C.removeBody}</p>
          <div className="dv-stack">
            <button type="button" className="dv-solid tap" onClick={() => setSheet(null)}>
              {C.keep}
            </button>
            <button type="button" className="dv-danger tap" onClick={remove}>
              {C.remove}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function QrSheet({ code, left, onClose }: { code: string; left: string; onClose: () => void }) {
  const qr = useMemo(() => qrPath(joinUrl(location.origin, code)), [code]);
  return (
    <div className="dv-sheet" role="dialog" aria-modal="true" aria-label={C.qrTitle}>
      <h2 className="dv-sheet-title">{C.qrTitle}</h2>
      <p className="dv-sheet-lead">{C.qrLead}</p>
      <div className="dv-qr">
        <svg
          role="img"
          aria-label={C.qrAria}
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          shapeRendering="crispEdges"
          data-code={code}
        >
          <path d={qr.d} />
        </svg>
      </div>
      <p className="dv-qr-hint">{C.noCamera}</p>
      <p className="dv-code">
        <span aria-hidden="true">{formatJoinCode(code)}</span>
        <span className="dv-sr">{C.codeAria(code)}</span>
      </p>
      <p className="dv-wait">
        <span className="dv-pulse" aria-hidden="true" />
        {C.waiting(left)}
      </p>
      <button type="button" className="dv-soft dv-close tap" onClick={onClose}>
        {C.close}
      </button>
    </div>
  );
}

/** 1초마다 바뀌는 지금 시각 (남은 시간 세기) */
function useSecond(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}
