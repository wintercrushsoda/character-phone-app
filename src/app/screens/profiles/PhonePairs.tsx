import {
  goBack,
  homeHref,
  navigate,
  pairHref,
  pairNewHref,
  useAccountData,
  useActions,
  useNow,
} from "@app/state";
import { Icon, useToast } from "@app/ui";
import { pairsInPhone, pairsNotInPhone } from "@core/profiles";
import type { PairId, Phone, PhoneColors } from "@core/types";
import { useState } from "react";
import { COPY } from "./copy";
import { NO_PHONE_TINT, PairFaces } from "./parts/Face";
import { ListSheet } from "./parts/ListSheet";
import { Missing, Page } from "./parts/Page";
import { Sheet, type SheetSpec } from "./parts/Sheet";

const T = COPY.phonePairs;

/** 폰에 담긴 페어: 담기 · 빼기 · 순서 바꾸기 · 폰 지우기 (시안 J1, M-04). 폰 관리 → 꾸미기 → 페어 */
export function PhonePairs({ phoneId }: { phoneId: string }) {
  const data = useAccountData();
  if (!data) return null;
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return <Missing backLabel={T.back} onBack={() => goBack(homeHref)} />;
  return <PhonePairsView phone={phone} />;
}

function PhonePairsView({ phone }: { phone: Phone }) {
  const data = useAccountData();
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  if (!data) return null;

  const rows = pairsInPhone(data, phone.id, now);
  const addable = pairsNotInPhone(data, phone.id, now);
  const close = () => setSheet(null);
  const open = (to: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(to);
  };

  const askRemove = (pairId: PairId, title: string) =>
    setSheet({
      title: T.removeTitle(title),
      body: T.removeBody,
      actions: [
        {
          label: T.removeYes,
          tone: "danger",
          onPick: () => {
            close();
            actions.removePairFromPhone(phone.id, pairId);
            toast(T.removed);
          },
        },
        { label: COPY.cancel, tone: "plain", onPick: close },
      ],
    });

  const askDeletePhone = () =>
    setSheet({
      title: T.deleteTitle(phone.name),
      body: T.deleteBody,
      actions: [
        {
          label: T.deleteYes,
          tone: "danger",
          onPick: () => {
            close();
            actions.deletePhone(phone.id);
            toast(T.deleted);
            navigate(homeHref, { replace: true });
          },
        },
        { label: COPY.cancel, tone: "plain", onPick: close },
      ],
    });

  const tint = (c: PhoneColors | null) => c ?? NO_PHONE_TINT;

  return (
    <Page
      title={T.title}
      big
      count={rows.length}
      backLabel={T.back}
      onBack={() => goBack(homeHref)}
      colors={phone.colors}
      action={
        <button
          type="button"
          className="pf-toggle pf-press"
          aria-pressed={editing}
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? T.done : T.edit}
        </button>
      }
      sheet={
        sheet ? (
          <Sheet spec={sheet} onClose={close} />
        ) : adding ? (
          <ListSheet
            title={T.add}
            body={addable.length ? T.addBody : T.addNone}
            rows={addable.map((p) => ({
              key: p.pairId,
              face: (
                <PairFaces
                  character={p.characterName}
                  persona={p.personaName}
                  colors={tint(p.colors)}
                  size={37}
                  characterPhoto={p.characterPhoto}
                  personaPhoto={p.personaPhoto}
                />
              ),
              name: p.title,
              sub: p.otherPhones.length ? T.otherPhones(p.otherPhones) : T.noPhone,
              end: "plus",
              onPick: () => {
                setAdding(false);
                actions.addPairToPhone(phone.id, p.pairId);
                toast(T.added(p.title));
              },
            }))}
            actions={[
              {
                label: T.makeNew,
                tone: "main",
                onPick: () => {
                  setAdding(false);
                  navigate(pairNewHref(phone.id));
                },
              },
              { label: COPY.close, tone: "plain", onPick: () => setAdding(false) },
            ]}
            onClose={() => setAdding(false)}
          />
        ) : null
      }
    >
      <p className="pf-big-sub">{T.heading(phone.name)}</p>

      {/* 담긴 페어: 이 순서 = 메신저 친구 목록 순서 */}
      <div className="pf-list pf-card--pairs">
        {rows.length === 0 && (
          <>
            <p className="pf-empty-title">{T.empty}</p>
            <p className="pf-empty-body">{T.emptyBody}</p>
          </>
        )}
        {rows.map((r, i) =>
          editing ? (
            <div key={r.pairId} className="pf-row pf-row--editing">
              <button
                type="button"
                className="pf-icon-btn pf-press"
                aria-label={T.removeLabel(r.title)}
                onClick={() => askRemove(r.pairId, r.title)}
              >
                <span className="pf-minus" aria-hidden="true" />
              </button>
              <span className="pf-row-text">
                <span className="pf-row-name">{r.title}</span>
                <span className="pf-row-sub num">{T.rowSub(r.rooms, r.days)}</span>
              </span>
              <button
                type="button"
                className="pf-icon-btn"
                aria-label={T.up(r.title)}
                disabled={i === 0}
                onClick={() => actions.movePair(phone.id, r.pairId, -1)}
              >
                <Icon name="chevronUp" size={20} stroke={1.8} />
              </button>
              <button
                type="button"
                className="pf-icon-btn"
                aria-label={T.down(r.title)}
                disabled={i === rows.length - 1}
                onClick={() => actions.movePair(phone.id, r.pairId, 1)}
              >
                <Icon name="chevronDown" size={20} stroke={1.8} />
              </button>
            </div>
          ) : (
            <a
              key={r.pairId}
              className="pf-row pf-row--pair"
              href={pairHref(r.pairId)}
              aria-label={T.open(r.title)}
              onClick={open(pairHref(r.pairId))}
            >
              <PairFaces
                character={r.characterName}
                persona={r.personaName}
                colors={phone.colors}
                characterPhoto={r.characterPhoto}
                personaPhoto={r.personaPhoto}
              />
              <span className="pf-row-text">
                <span className="pf-row-name">
                  {r.title}
                  {i === 0 && <span className="pf-lock-badge">{T.lockBadge}</span>}
                </span>
                <span className="pf-row-sub num">{T.rowSub(r.rooms, r.days)}</span>
              </span>
              <Icon name="chevronRight" size={18} stroke={1.8} color="var(--text-3)" />
            </a>
          ),
        )}
      </div>
      <p className="pf-hint pf-hint--list">{editing ? T.hintEditing : T.hint}</p>

      <div className="pf-danger-wrap" style={{ marginTop: 36 }}>
        <button type="button" className="pf-danger" onClick={askDeletePhone}>
          {T.deletePhone}
        </button>
      </div>
      <div className="pf-bottom-space" />

      {!editing && (
        <div className="pf-fab-wrap">
          <button type="button" className="pf-fab pf-press" onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} stroke={2.2} />
            {T.add}
          </button>
        </div>
      )}
    </Page>
  );
}
