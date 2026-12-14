import { characterHref, goBack, homeHref, navigate, personaHref, useAccountData } from "@app/state";
import { Icon } from "@app/ui";
import { listCharacters, listPersonas, type PeopleRow } from "@core/profiles";
import type { PhoneColors } from "@core/types";
import { useState } from "react";
import { COPY } from "./copy";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "./parts/Face";
import { Page } from "./parts/Page";
import { Sheet } from "./parts/Sheet";
import { type ProfileTarget, QuickEdit } from "./QuickEdit";

const T = COPY.profiles;

/**
 * 프로필 (폰 관리 → 메뉴 → 프로필, 시안 S1 B안).
 * 캐릭터와 나를 한 화면에 두 묶음으로. 줄을 누르면 새 화면 대신 편집 창이 뜬다
 * (모바일은 아래 창, PC는 오른쪽 창). 사진·페어·지우기는 창의 "자세히"에서 전체 편집 화면으로.
 */
export function ProfileList() {
  const data = useAccountData();
  const [editing, setEditing] = useState<ProfileTarget | null>(null);
  const [still, setStill] = useState(false);
  const [adding, setAdding] = useState(false);
  const open = (t: ProfileTarget) => {
    setStill(editing !== null);
    setEditing(t);
  };
  if (!data) return null;
  const characters = listCharacters(data);
  const personas = listPersonas(data);

  const sheet = adding ? (
    <Sheet
      spec={{
        title: T.addTitle,
        actions: [
          { label: T.newCharacter, tone: "main", onPick: () => navigate(characterHref("new")) },
          { label: T.newPersona, tone: "plain", onPick: () => navigate(personaHref("new")) },
          { label: COPY.cancel, tone: "plain", onPick: () => setAdding(false) },
        ],
      }}
      onClose={() => setAdding(false)}
    />
  ) : editing ? (
    <QuickEdit
      key={`${editing.kind}:${editing.id}`}
      target={editing}
      still={still}
      onTarget={open}
      onClose={() => setEditing(null)}
    />
  ) : null;

  return (
    <Page
      title={T.title}
      big
      count={characters.length + personas.length}
      backLabel={COPY.toPhones}
      onBack={() => goBack(homeHref)}
      sheet={sheet}
      action={
        <button
          type="button"
          className="pf-add pf-press"
          aria-label={T.add}
          onClick={() => setAdding(true)}
        >
          <Icon name="plus" size={20} stroke={2.2} />
        </button>
      }
    >
      <div className="pf-list-wrap">
        <Group
          title={T.characters}
          empty={COPY.character.empty}
          rows={characters}
          tint={(r) => r.colors ?? NO_PHONE_TINT}
          onPick={(id) => open({ kind: "character", id })}
        />
        <Group
          title={T.personas}
          empty={COPY.persona.empty}
          rows={personas}
          tint={() => PERSONA_TINT}
          onPick={(id) => open({ kind: "persona", id })}
        />
        <p className="pf-hint pf-hint--list">{T.hint}</p>
      </div>
    </Page>
  );
}

/** 묶음 이름 13/600 + 유리 카드 (줄 64, 얼굴 40) */
function Group({
  title,
  empty,
  rows,
  tint,
  onPick,
}: {
  title: string;
  empty: string;
  rows: PeopleRow[];
  tint: (row: PeopleRow) => PhoneColors;
  onPick: (id: string) => void;
}) {
  return (
    <section className="pf-group" aria-label={title}>
      <h2 className="pf-group-title">{title}</h2>
      <div className="pf-list">
        {rows.length === 0 && <p className="pf-empty">{empty}</p>}
        {rows.map((r) => (
          <button
            key={r.id}
            type="button"
            className="pf-row pf-row--list pf-row--profile"
            aria-label={T.edit(r.name)}
            onClick={() => onPick(r.id)}
          >
            <Face name={r.name} colors={tint(r)} size={40} radius={12} photo={r.photo} />
            <span className="pf-row-text">
              <span className="pf-row-name">{r.name}</span>
            </span>
            <span className="pf-row-end num">
              {r.pairCount > 0 && COPY.pairCount(r.pairCount)}
              <Icon name="chevronRight" size={18} stroke={1.8} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
