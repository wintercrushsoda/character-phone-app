import { checkJoin, type Failure, refreshSession, requestJoin } from "@app/devices";
import {
  describeDevice,
  formatJoinCode,
  type JoinRequestView,
  normalizeJoinCode,
} from "@core/devices";
import { useEffect, useRef, useState } from "react";
import { JOIN_COPY as C } from "./copy";
import { ThisDevice } from "./parts";

const POLL_MS = 2000;

type Phase = "sending" | "wait" | "type" | "ok" | "denied" | "expired";

const errorText = (f: Failure) =>
  f.error === "wrong-code" || f.error === "bad-request"
    ? C.wrongCode
    : f.error === "code-busy"
      ? C.codeBusy
      : f.error === "code-expired"
        ? C.leadExpired
        : f.error === "too-many-tries"
          ? C.tooMany
          : C.offline;

/**
 * 새 기기에서 (시안 E5, D-02). QR로 `/join/#<숫자>`를 열면 숫자가 이미 들어 있고,
 * 원래 기기에서 "연결"을 누를 때까지 기다린다. 카메라가 없으면 숫자를 직접 넣는다.
 */
export function JoinScreen({ registered, onDone }: { registered: boolean; onDone: () => void }) {
  // 이미 등록된 기기로 열었으면 연결할 것이 없다 (연결된 뒤에는 "연결됐어요"를 그대로 보여 준다)
  const [already] = useState(registered);
  const me = describeDevice(navigator.userAgent);
  const fromHash = normalizeJoinCode(location.hash);
  const [code, setCode] = useState(fromHash ?? "");
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState<Phase>(fromHash ? "sending" : "type");
  const [error, setError] = useState("");
  const req = useRef<JoinRequestView | null>(null);

  const send = async (c: string) => {
    setCode(c);
    setError("");
    setPhase("sending");
    const res = await requestJoin(c);
    if (!res.ok) {
      setError(errorText(res));
      setPhase("type");
      return;
    }
    req.current = { requestId: res.requestId, secret: res.secret };
    setPhase("wait");
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: 처음 열었을 때 한 번만
  useEffect(() => {
    if (already) onDone();
    else if (fromHash) void send(fromHash);
  }, []);

  // 원래 기기가 답할 때까지 묻는다
  useEffect(() => {
    if (phase !== "wait") return;
    let stop = false;
    const id = setInterval(async () => {
      const r = req.current;
      if (!r) return;
      const res = await checkJoin(r);
      if (stop || !res.ok) return;
      if (res.state === "approved") {
        await refreshSession();
        setPhase("ok");
      } else if (res.state === "denied") setPhase("denied");
      else if (res.state === "expired") setPhase("expired");
    }, POLL_MS);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [phase]);

  const ok = phase === "ok";
  const failed = phase === "denied" || phase === "expired";
  const typing = phase === "type" || failed;
  // 이미 보낸 요청이 살아 있을 때만 "취소"로 기다림에 돌아간다
  const canSwap = !typing || (req.current !== null && !failed);
  const title = ok ? C.titleDone : failed ? C.titleFailed : C.title;
  const lead = ok
    ? C.leadDone
    : phase === "denied"
      ? C.leadDenied
      : phase === "expired"
        ? C.leadExpired
        : typing
          ? C.leadType
          : C.leadWait;

  return (
    <main className="st">
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="st-inner">
          <div className="st-head" aria-hidden="true" />
          <h1 className="st-title dv-join-title">{title}</h1>
          <p className="st-lead">{lead}</p>

          {typing ? (
            <div className="dv-pop dv-type">
              <label className="dv-type-box st-glass">
                <span className="dv-type-label">{C.typeLabel}</span>
                <input
                  className="dv-type-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  placeholder="000 000"
                  value={typed}
                  // biome-ignore lint/a11y/noAutofocus: 숫자 넣기를 고른 뒤 바로 넣게 한다
                  autoFocus
                  onChange={(e) => {
                    const d = e.target.value.replace(/\D/g, "").slice(0, 6);
                    setTyped(d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d);
                    if (d.length === 6) void send(d);
                  }}
                />
              </label>
              {error && (
                <p className="dv-error dv-pop" role="status">
                  {error}
                </p>
              )}
              <p className="st-hint">{C.typeHint}</p>
            </div>
          ) : (
            <div className="dv-codecard st-glass">
              <span className="dv-codecard-hint">{C.matchHint}</span>
              <span className="dv-codecard-code">
                <span aria-hidden="true">{formatJoinCode(code)}</span>
                <span className="dv-sr">{C.codeAria(code)}</span>
              </span>
              <div className="dv-codecard-state" role="status">
                {ok ? (
                  <>
                    <span className="dv-dot" data-ok="true" aria-hidden="true" />
                    <span className="dv-pop dv-strong">{C.done}</span>
                  </>
                ) : (
                  <>
                    <span className="st-spin" aria-hidden="true" />
                    <span className="st-dim">{C.waiting}</span>
                  </>
                )}
              </div>
            </div>
          )}

          <ThisDevice
            label={C.thisDevice}
            name={me.name}
            kind={me.kind}
            ok={ok}
            state={ok ? C.connected : C.before}
          />

          <div className="st-actions dv-actions">
            {ok ? (
              <button type="button" className="st-primary tap" onClick={onDone}>
                {C.openPhones}
              </button>
            ) : canSwap ? (
              <button
                type="button"
                className="dv-soft tap"
                onClick={() => {
                  setTyped("");
                  setError("");
                  // 숫자 넣기를 그만두면 보내 둔 요청을 계속 기다린다
                  setPhase(typing ? "wait" : "type");
                }}
              >
                {typing ? C.cancel : C.typeInstead}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}
