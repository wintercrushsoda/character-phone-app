import { useBackupStatus } from "@app/backup";
import { usePhotos } from "@app/photos";
import { backupHref, navigate, useAccountData, useActions, useNow } from "@app/state";
import { Icon } from "@app/ui";
import { phoneDeletePlan } from "@core/profiles";
import type { Phone } from "@core/types";
import { useEffect, useRef, useState } from "react";
import { DELETE_COPY as T } from "../copy";
import "../deletePhone.css";

type Mode = "phone" | "pairs";

/**
 * 폰 지우기 창 (시안 X1·X2). 두 단계: 지울 범위 고르기(폰만 · 페어까지, 백업 권유) → 폰 이름 적고 지우기.
 * 폰 목록(길게 누르기 메뉴)과 폰 안 폰 설정 맨 아래에서 연다.
 * inPhone이면 폰 화면 안에 아래 창으로, 아니면 모바일 아래 창 · PC 가운데 창(420px).
 * 지우면 onDeleted에 알림 글(지운 뒤 알약)과 가운데에 둘 옆 폰 순서를 넘긴다.
 */
export function DeletePhoneSheet({
  phone,
  inPhone = false,
  onClose,
  onDeleted,
}: {
  phone: Phone;
  inPhone?: boolean;
  onClose: () => void;
  onDeleted: (message: string, index: number) => void;
}) {
  const data = useAccountData();
  const actions = useActions();
  const now = useNow();
  const backup = useBackupStatus(now);
  const photos = usePhotos(phone.id)?.length ?? 0;
  const [step, setStep] = useState<"pick" | "type">("pick");
  const [mode, setMode] = useState<Mode>("phone");
  const [typed, setTyped] = useState("");
  const first = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !e.isComposing && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  useEffect(() => {
    if (step === "pick") first.current?.focus({ preventScroll: true });
    else field.current?.focus({ preventScroll: true });
  }, [step]);

  if (!data) return null;
  const plan = phoneDeletePlan(data, phone.id);
  const pairsMode = mode === "pairs";
  const gone = plan.onlyPairs.length;
  const ready = typed.trim() === phone.name;
  const sharedNames = plan.sharedPairs
    .map((id) => data.pairs.find((p) => p.id === id))
    .map((p) => (p ? data.characters.find((c) => c.id === p.characterId)?.name : undefined))
    .filter((n): n is string => !!n);

  const doDelete = () => {
    if (!ready) return;
    // 지운 뒤 가운데에 둘 옆 폰: 뒤 폰이 당겨 오고, 마지막 폰이었으면 앞 폰
    const i = data.phones.findIndex((p) => p.id === phone.id);
    const at = Math.max(0, Math.min(i, data.phones.length - 2));
    actions.deletePhone(phone.id, pairsMode);
    onDeleted(
      pairsMode && gone > 0 ? T.doneWithPairs(phone.name, gone) : T.done(phone.name, plan.pairs),
      at,
    );
  };

  return (
    <div className="dp-wrap" data-in-phone={inPhone || undefined}>
      <button type="button" className="dp-scrim mo-scrim" aria-label={T.cancel} onClick={onClose} />
      <div
        className="dp-sheet mo-sheet glass-dark"
        role="dialog"
        aria-modal="true"
        aria-label={T.label}
      >
        <span className="dp-handle" aria-hidden="true" />
        {step === "pick" ? (
          <>
            <div className="dp-head">
              <span className="dp-thumb" aria-hidden="true" />
              <span className="dp-head-text">
                <span className="dp-title">{T.ask(phone.name)}</span>
                <span className="dp-counts num">{T.counts(plan.pairs, photos, plan.memos)}</span>
              </span>
            </div>
            <div role="radiogroup" aria-label={T.scope} className="dp-opts">
              <Option
                ref={first}
                on={!pairsMode}
                kind="phone"
                title={T.phoneOnly}
                body={T.phoneOnlyBody(photos, plan.memos, plan.pairs)}
                onPick={() => setMode("phone")}
              />
              <Option
                on={pairsMode}
                kind="pairs"
                title={T.withPairs}
                body={T.withPairsBody(gone, plan.onlyMessages)}
                note={sharedNames.length ? T.shared(sharedNames) : undefined}
                onPick={() => setMode("pairs")}
              />
            </div>
            <p className="dp-keep">
              <Icon name="person" size={16} stroke={2} />
              <span>{T.keepProfiles}</span>
            </p>
            <div className="dp-backup">
              <Icon name="export" size={20} stroke={1.9} />
              <span className="dp-backup-text">
                {T.backup}
                <span>{T.backupWhen(backup.days)}</span>
              </span>
              <button type="button" className="dp-small" onClick={() => navigate(backupHref)}>
                {T.backupNow}
              </button>
            </div>
            <div className="dp-actions">
              <button type="button" className="dp-btn" onClick={onClose}>
                {T.cancel}
              </button>
              <button
                type="button"
                className="dp-btn dp-btn--main"
                onClick={() => {
                  setTyped("");
                  setStep("type");
                }}
              >
                {T.next}
              </button>
            </div>
          </>
        ) : (
          <>
            <span className="dp-danger-tile" aria-hidden="true">
              <Icon name="trash" size={26} stroke={1.8} />
            </span>
            <p className="dp-final">{T.cannotUndo}</p>
            <p className="dp-sum">
              {pairsMode && gone > 0
                ? T.sumWithPairs(phone.name, photos, plan.memos, gone, plan.onlyMessages)
                : T.sumPhone(phone.name, photos, plan.memos)}
            </p>
            <label className="dp-field-label" htmlFor="dp-name">
              {T.typeName[0]}
              <b>{phone.name}</b>
              {T.typeName[1](phone.name)}
            </label>
            <input
              id="dp-name"
              ref={field}
              className="dp-field"
              data-ready={ready}
              autoComplete="off"
              spellCheck={false}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && doDelete()}
            />
            <div className="dp-actions">
              <button type="button" className="dp-btn" onClick={() => setStep("pick")}>
                {T.back}
              </button>
              <button
                type="button"
                className="dp-btn dp-btn--danger"
                aria-disabled={!ready}
                onClick={doDelete}
              >
                {pairsMode && gone > 0 ? T.deleteWithPairs(gone) : T.deletePhone}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Option({
  ref,
  on,
  kind,
  title,
  body,
  note,
  onPick,
}: {
  ref?: React.Ref<HTMLButtonElement>;
  on: boolean;
  kind: Mode;
  title: string;
  body: string;
  note?: string;
  onPick: () => void;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: 카드 전체를 누르는 고르기라 버튼에 radio 역할을 준다
    <button
      ref={ref}
      type="button"
      role="radio"
      aria-checked={on}
      className="dp-opt"
      data-kind={kind}
      onClick={onPick}
    >
      <span className="dp-ring" aria-hidden="true" />
      <span className="dp-opt-text">
        <span className="dp-opt-title">{title}</span>
        <span className="dp-opt-body">{body}</span>
        {note && <span className="dp-opt-note">{note}</span>}
      </span>
    </button>
  );
}
