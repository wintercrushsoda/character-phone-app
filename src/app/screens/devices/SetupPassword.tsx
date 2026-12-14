import { refreshSession, register, setPassword as savePassword } from "@app/devices";
import { Icon } from "@app/ui";
import { describeDevice, PASSWORD_MIN_LENGTH, type SessionView } from "@core/devices";
import { type FormEvent, useState } from "react";
import { PASSWORD_COPY as C, PASSWORD_SET_COPY as S } from "./copy";
import { ThisDevice } from "./parts";

type Phase = "idle" | "checking" | "wrong" | "ok";

/**
 * 첫 설정 1단계: 설치 비밀번호 (시안 E1, D-01). ② 내 서버로 열었는데 이 기기가 등록 안 됐으면 이 화면.
 * 비밀번호가 맞으면 서버가 기기 쿠키를 넣어 준다. "다음"은 2단계 AI 키(E2)로 간다.
 * 이 앞에 화면이 없어서 시안의 뒤로 버튼 자리는 비워 둔다.
 *
 * 아직 비밀번호가 없고 배포한 지 30분 안이면 "정하기" 모드로 연다:
 * 같은 모양에 "비밀번호 확인" 칸만 하나 더 있고, 정하면 그 자리에서 이 기기가 등록된다.
 */
export function SetupPassword({
  session,
  onNext,
  onJoin,
}: {
  session: SessionView;
  onNext: () => void;
  onJoin: () => void;
}) {
  const [setting, setSetting] = useState(!session.passwordSet && session.setupOpenUntil !== null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState(session.passwordSet || setting ? "" : C.notSet);
  const [help, setHelp] = useState(false);
  // 흔들림을 다시 보이려고 틀릴 때마다 바꾼다
  const [shakeKey, setShakeKey] = useState(0);
  const me = describeDevice(navigator.userAgent);
  const first = session.deviceCount === 0;
  const minutesLeft = Math.max(1, Math.ceil(((session.setupOpenUntil ?? 0) - Date.now()) / 60_000));

  const fail = (message: string) => {
    setPhase("wrong");
    setShakeKey((k) => k + 1);
    setError(message);
  };

  /** 정하기 모드에서 "정하고 이 기기 등록" */
  const create = async () => {
    if (password.length < PASSWORD_MIN_LENGTH) return fail(S.tooShort(PASSWORD_MIN_LENGTH));
    if (password !== confirm) return fail(S.mismatch);
    setPhase("checking");
    const res = await savePassword(password);
    if (res.ok) {
      setPhase("ok");
      setError("");
      return;
    }
    if (res.error === "password-already-set") {
      // 그 사이 다른 곳에서 정했으면 보통 모드로 돌아가 그 비밀번호를 받는다
      setSetting(false);
      setPassword("");
      setConfirm("");
      return fail(S.taken);
    }
    fail(
      res.error === "setup-closed"
        ? S.closed
        : res.error === "password-too-short"
          ? S.tooShort(PASSWORD_MIN_LENGTH)
          : C.offline,
    );
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (phase === "checking") return;
    if (phase === "ok") {
      await refreshSession();
      onNext();
      return;
    }
    if (password === "") return;
    if (setting) return create();
    setPhase("checking");
    const res = await register(password);
    if (res.ok) {
      setPhase("ok");
      setError("");
      setHelp(false);
      return;
    }
    setPhase("wrong");
    setShakeKey((k) => k + 1);
    setError(
      res.error === "wrong-password"
        ? C.wrong
        : res.error === "too-many-tries"
          ? C.tooMany(res.retryAfter ?? 600)
          : res.error === "password-not-set"
            ? C.notSet
            : C.offline,
    );
  };

  const wrong = phase === "wrong" && error === C.wrong;

  return (
    <main className="st">
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <form className="st-inner" onSubmit={submit}>
          <header className="st-head st-head--step">
            <span aria-hidden="true" className="dv-head-gap" />
            <span className="st-step">{C.step}</span>
          </header>
          <h1 className="st-title">{setting ? S.title : C.title}</h1>
          <p className="st-lead">
            {setting ? S.lead : C.lead}
            <br />
            {setting ? S.leadMore : first ? C.leadFirst : C.leadMore}
          </p>

          <label
            key={shakeKey}
            className="dv-field st-glass"
            data-wrong={phase === "wrong"}
            data-shake={shakeKey > 0 && phase === "wrong"}
          >
            <span className="dv-sr">{setting ? S.label : C.label}</span>
            <input
              className="dv-password"
              type={show ? "text" : "password"}
              autoComplete={setting ? "new-password" : "current-password"}
              placeholder={setting ? S.placeholder : undefined}
              autoCapitalize="off"
              spellCheck={false}
              value={password}
              disabled={phase === "ok"}
              onChange={(e) => {
                setPassword(e.target.value);
                if (phase === "wrong") setPhase("idle");
              }}
            />
            <button
              type="button"
              className="dv-eye tap"
              aria-label={show ? C.hide : C.show}
              aria-pressed={show}
              onClick={() => setShow(!show)}
            >
              <Icon name="eye" size={20} stroke={1.8} />
            </button>
          </label>

          {setting && (
            <label
              className="dv-field st-glass"
              data-wrong={phase === "wrong" && error === S.mismatch}
            >
              <span className="dv-sr">{S.confirmLabel}</span>
              <input
                className="dv-password"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                autoCapitalize="off"
                spellCheck={false}
                placeholder={S.confirmPlaceholder}
                value={confirm}
                disabled={phase === "ok"}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  if (phase === "wrong") setPhase("idle");
                }}
              />
            </label>
          )}

          <div role="status">
            {error && (
              <div className="dv-pop dv-error-box">
                <p className="dv-error">{error}</p>
                {wrong && (
                  <button
                    type="button"
                    className="dv-link"
                    aria-expanded={help}
                    onClick={() => setHelp(!help)}
                  >
                    {C.forgot}
                  </button>
                )}
                {wrong && help && <p className="dv-pop dv-help">{C.forgotHelp}</p>}
              </div>
            )}
          </div>

          <ThisDevice
            label={C.thisDevice}
            name={me.name}
            kind={me.kind}
            ok={phase === "ok"}
            state={phase === "ok" ? C.done : first ? C.first : C.before}
          />
          <p className="st-hint dv-hint">
            {setting && phase !== "ok" ? S.left(minutesLeft) : C.hint}
          </p>
          {!first && !setting && phase !== "ok" && (
            <button type="button" className="dv-link dv-join" onClick={onJoin}>
              {C.joinInstead}
            </button>
          )}

          <div className="st-actions dv-actions">
            <button
              type="submit"
              className="st-primary dv-primary tap"
              aria-busy={phase === "checking"}
              aria-disabled={phase !== "ok" && password === ""}
            >
              {phase === "checking" && <span className="st-spin dv-spin-dark" aria-hidden="true" />}
              {phase === "checking"
                ? setting
                  ? S.checking
                  : C.checking
                : phase === "ok"
                  ? C.next
                  : setting
                    ? S.submit
                    : C.submit}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
