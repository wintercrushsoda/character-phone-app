import {
  characterHref,
  navigate,
  personaHref,
  useAccountData,
  useActions,
  useBackLayer,
} from "@app/state";
import { Icon } from "@app/ui";
import { colorsOfCharacter, pairsOfCharacter, pairsOfPersona, speechLines } from "@core/profiles";
import type { AccountData, CharacterId, PersonaId } from "@core/types";
import { useEffect, useRef, useState } from "react";
import { COPY } from "./copy";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "./parts/Face";

const T = COPY.profiles;
/** 손을 멈추고 이만큼 지나면 저장한다 */
const SAVE_AFTER_MS = 600;

export interface ProfileTarget {
  kind: "character" | "persona";
  id: string;
}

interface Draft {
  name: string;
  profile: string;
}

/** 고치는 사람과, 같은 페어의 상대(있으면) */
function lookUp(data: AccountData, t: ProfileTarget) {
  if (t.kind === "character") {
    const person = data.characters.find((c) => c.id === t.id);
    const pair = pairsOfCharacter(data, t.id as CharacterId)[0];
    const other = pair && data.personas.find((p) => p.id === pair.personaId);
    return {
      person,
      other: other ? { kind: "persona" as const, id: other.id, name: other.name } : null,
    };
  }
  const person = data.personas.find((p) => p.id === t.id);
  const pair = pairsOfPersona(data, t.id as PersonaId)[0];
  const other = pair && data.characters.find((c) => c.id === pair.characterId);
  return {
    person,
    other: other ? { kind: "character" as const, id: other.id, name: other.name } : null,
  };
}

/**
 * 프로필 편집 창 (시안 S1 B안 · S2). 모바일은 아래 창, PC는 오른쪽 창.
 * 손잡이 → 제목 + 완료 → (같은 페어 상대가 있으면) 캐릭터 ↔ 나 → 얼굴 + 이름 → 설정 글 →
 * (캐릭터만) 말투 예시 → 저장 상태 + 자세히. 저장 단추 없이 고치는 대로 저장한다.
 */
export function QuickEdit({
  target,
  onTarget,
  onClose,
  still = false,
}: {
  target: ProfileTarget;
  onTarget: (t: ProfileTarget) => void;
  onClose: () => void;
  /** 열린 창에서 다른 사람으로 바꿀 때는 다시 올라오지 않는다 */
  still?: boolean;
}) {
  const data = useAccountData();
  const actions = useActions();
  const found = data ? lookUp(data, target) : null;
  const person = found?.person;
  const [draft, setDraft] = useState<Draft>({
    name: person?.name ?? "",
    profile: person?.profile ?? "",
  });
  const [state, setState] = useState<"saved" | "saving">("saved");

  // 저장은 마지막 값으로. 창을 닫거나 상대로 바꿀 때 남은 저장을 바로 한다
  const latest = useRef({ draft, data, pending: false });
  latest.current.draft = draft;
  latest.current.data = data;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const { draft: d, data: now, pending } = latest.current;
    if (!pending || !now) return;
    const name = d.name.trim();
    if (!name) return;
    latest.current.pending = false;
    if (target.kind === "character") {
      const c = now.characters.find((x) => x.id === target.id);
      if (c) actions.saveCharacter({ ...c, name, profile: d.profile });
    } else {
      const p = now.personas.find((x) => x.id === target.id);
      if (p) actions.savePersona({ ...p, name, profile: d.profile });
    }
    setState("saved");
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => flushRef.current(), []);

  // 뒤로 가기·Esc로 닫힌다
  const close = () => {
    flush();
    onClose();
  };
  useBackLayer(true, () => {
    flushRef.current();
    onClose();
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        flushRef.current();
        onClose();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  if (!data || !found || !person) return null;

  const change = (key: keyof Draft, value: string) => {
    setDraft((d) => ({ ...d, [key]: value }));
    latest.current.pending = true;
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), SAVE_AFTER_MS);
  };

  const isCharacter = target.kind === "character";
  const C = isCharacter ? COPY.character : COPY.persona;
  const tint = isCharacter
    ? (colorsOfCharacter(data, target.id as CharacterId) ?? NO_PHONE_TINT)
    : PERSONA_TINT;
  const detail = isCharacter ? characterHref(target.id) : personaHref(target.id);
  const goDetail = () => {
    flush();
    navigate(detail);
  };
  const lines =
    isCharacter && "speechExamples" in person ? speechLines(person.speechExamples).length : 0;
  const nameless = !draft.name.trim();
  const status = nameless ? T.needName : state === "saving" ? T.saving : T.saved;

  const tabs = found.other
    ? isCharacter
      ? [
          { t: target, name: draft.name || C.namePlaceholder },
          { t: found.other, name: found.other.name },
        ]
      : [
          { t: found.other, name: found.other.name },
          { t: target, name: draft.name || C.namePlaceholder },
        ]
    : null;

  return (
    <>
      <div
        className={`pf-sheet-veil pfq-veil${still ? "" : " mo-scrim"}`}
        aria-hidden="true"
        onClick={close}
      />
      <div
        className={`pfq glass-dark${still ? "" : " mo-sheet"}`}
        role="dialog"
        aria-modal="true"
        aria-label={T.editTitle}
      >
        <span className="pfq-handle" aria-hidden="true" />
        <div className="pfq-head">
          <p className="pfq-title">{T.editTitle}</p>
          <button type="button" className="pfq-done tap" onClick={close}>
            {T.done}
          </button>
        </div>

        {tabs && (
          <div className="pfq-tabs" role="tablist" aria-label={T.who}>
            {tabs.map(({ t, name }) => {
              const on = t.kind === target.kind && t.id === target.id;
              return (
                <button
                  key={`${t.kind}:${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className="pfq-tab"
                  onClick={() => {
                    if (on) return;
                    flush();
                    onTarget({ kind: t.kind, id: t.id });
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        <div className="pfq-who">
          <button
            type="button"
            className="pfq-face"
            aria-label={COPY.photo.change}
            onClick={goDetail}
          >
            <Face name={draft.name} colors={tint} size={72} radius={22} photo={person.photoId} />
            <span className="pfq-camera" aria-hidden="true">
              <Icon name="camera" size={14} stroke={2.2} />
            </span>
          </button>
          <label className="pfq-name">
            <input
              value={draft.name}
              placeholder={C.namePlaceholder}
              aria-label={COPY.nameLabel}
              onChange={(e) => change("name", e.target.value)}
            />
            <span className="pfq-name-label" aria-hidden="true">
              {COPY.nameLabel}
            </span>
          </label>
        </div>

        <p className="pfq-label">{isCharacter ? C.profile : T.personaNote}</p>
        <textarea
          className="pfq-note"
          aria-label={isCharacter ? C.profile : T.personaNote}
          value={draft.profile}
          placeholder={C.profilePlaceholder}
          onChange={(e) => change("profile", e.target.value)}
        />

        {isCharacter && (
          <button type="button" className="pfq-row" onClick={goDetail}>
            <span>{COPY.character.speech}</span>
            <span className="pfq-row-end num">
              {T.speechLines(lines)}
              <Icon name="chevronRight" size={14} stroke={2.4} />
            </span>
          </button>
        )}

        <div className="pfq-foot">
          <span className="pfq-state" role="status" data-state={nameless ? "wait" : state}>
            <span className="pfq-dot" aria-hidden="true" />
            {status}
          </span>
          <button type="button" className="pfq-more" onClick={goDetail}>
            {T.more}
            <Icon name="chevronRight" size={14} stroke={2.4} />
          </button>
        </div>
      </div>
    </>
  );
}
