import { useAccountData, useActions } from "@app/state";
import { phoneColorVars } from "@app/theme";
import { Icon } from "@app/ui";
import type { TalkDraft } from "@core/talkImport";
import type { CharacterId, PairId, PersonaId, PhoneColors } from "@core/types";
import { useState } from "react";
import { COPY } from "../copy";
import { Face, PERSONA_TINT } from "./Face";
import { LineList, rowChanger } from "./ImportSteps";
import { ImportTalk } from "./ImportTalk";
import { clearSession } from "./importSession";

const T = COPY.importTalk;

/** 새 페어를 만들 때 넘기는 칸 */
export interface StartPairFields {
  characterId: CharacterId;
  /** 방금 만든 캐릭터 이름 (새 폰 이름 기본값 등) */
  characterName: string;
  personaId: PersonaId;
  relationship: string;
  greeting: string;
  memory: string;
}

/** 다 만든 결과 */
export interface StartResult {
  pairId: PairId;
  characterName: string;
  /** 넣은 이야기 줄 수 */
  storyLines: number;
}

/**
 * 캐릭터를 어떻게 시작할지 고르는 두 카드 (시안 N1·N2).
 * 새 페어·새 폰의 첫 페어에서 캐릭터가 비어 있을 때 보인다.
 */
export function StartChoice({
  onFile,
  onSelf,
  colors,
}: {
  onFile: () => void;
  onSelf: () => void;
  /** 포인트 색으로 쓸 폰 색 (없으면 화면의 색) */
  colors?: PhoneColors;
}) {
  return (
    <section
      className="st-choice"
      aria-label={T.startTitle}
      style={colors ? phoneColorVars(colors) : undefined}
    >
      <h2 className="st-choice-title">{T.startTitle}</h2>
      <button
        type="button"
        className="st-card st-card--main glass-widget pf-press"
        onClick={onFile}
      >
        <span className="st-card-icon" aria-hidden="true">
          <Icon name="file" size={22} stroke={1.8} />
        </span>
        <span className="st-card-text">
          <b>
            {T.startFile}
            <span className="st-tag">{T.recommend}</span>
          </b>
          <span>{T.startFileBody}</span>
        </span>
        <Icon name="chevronRight" size={18} stroke={2} />
      </button>
      <button type="button" className="st-card glass-widget pf-press" onClick={onSelf}>
        <span className="st-card-icon" aria-hidden="true">
          <Icon name="edit" size={22} stroke={1.8} />
        </span>
        <span className="st-card-text">
          <b>{T.startSelf}</b>
          <span>{T.startSelfBody}</span>
        </span>
        <Icon name="chevronRight" size={18} stroke={2} />
      </button>
    </section>
  );
}

/**
 * 대화 파일로 시작하기 (시안 N1·N2). 가져오기 3단계 창을 열고, ③에서 새 캐릭터 이름·나를 정해
 * 캐릭터 → 페어(관계·이야기) → 대화방을 한 번에 만든다. 페어를 어디에 담을지는 makePair가 정한다.
 * - onDone(result, next): 완료 화면에서 "대화 시작하기"(chat)·"페어 목록으로"(list)를 누르면 부른다.
 * - skipDone: 완료 화면 없이 만든 바로 뒤 onDone(result)을 부른다.
 */
export function StartFromTalk({
  colors,
  makePair,
  onDone,
  onClose,
  skipDone = false,
  target = "new",
}: {
  colors: PhoneColors;
  makePair: (fields: StartPairFields) => PairId;
  onDone: (result: StartResult, next?: "chat" | "list") => void;
  onClose: () => void;
  skipDone?: boolean;
  /** 같은 자리면 창을 닫았다 열어도 분석·초안이 이어진다 (새 페어·새 폰·길잡이를 나눌 때) */
  target?: string;
}) {
  const data = useAccountData();
  const actions = useActions();
  const [name, setName] = useState("");
  const [nameFrom, setNameFrom] = useState<"title" | "speaker" | "">("");
  /** 사람이 이름 칸을 고쳤는지 (고쳤으면 파일에서 찾은 이름으로 덮지 않는다) */
  const [typed, setTyped] = useState(false);
  const personas = [...(data?.personas ?? [])].sort((a, b) => b.updatedAt - a.updatedAt);
  const [personaId, setPersonaId] = useState<string>("");
  const [pickingMe, setPickingMe] = useState(false);
  const [made, setMade] = useState<StartResult | null>(null);

  const persona = personas.find((p) => p.id === personaId) ?? personas[0];
  const meName = persona?.name ?? T.groupMe;
  const trimmed = name.trim();

  const create = (picked: TalkDraft) => {
    if (!trimmed || !persona) return;
    const characterId = actions.saveCharacter({
      name: trimmed,
      photoId: null,
      profile: picked.personality.join("\n"),
      speechExamples: picked.speech.join("\n"),
    });
    const pairId = makePair({
      characterId,
      characterName: trimmed,
      personaId: persona.id,
      relationship: picked.relationship.join("\n"),
      greeting: "",
      memory: picked.memory.join("\n"),
    });
    const result = { pairId, characterName: trimmed, storyLines: picked.memory.length };
    clearSession(target);
    if (skipDone) onDone(result);
    else setMade(result);
  };

  const done = made && (
    <div className="st-done">
      <div className="st-done-faces">
        <Face name={made.characterName} colors={colors} size={76} radius={26} />
        <span aria-hidden="true">×</span>
        <Face name={meName} colors={PERSONA_TINT} size={76} radius={26} photo={persona?.photoId} />
      </div>
      <h2>{T.madeTitle(`${made.characterName} × ${meName}`)}</h2>
      <p>{T.madeBody(made.storyLines)}</p>
      <button type="button" className="it-main pf-press" onClick={() => onDone(made, "chat")}>
        {T.startChat}
      </button>
      <button type="button" className="st-done-link pf-press" onClick={() => onDone(made, "list")}>
        {T.toList}
      </button>
    </div>
  );

  return (
    <ImportTalk
      target={target}
      character={trimmed}
      me={meName}
      colors={colors}
      onClose={onClose}
      newPair={{
        onFoundName: (found, from) => {
          if (typed) return;
          setName(found);
          setNameFrom(from);
        },
        done,
        top: (rows, setRows) => (
          <>
            <section className="it-group">
              <div className="it-group-head">
                <h3>{T.groupNewCharacter}</h3>
              </div>
              <div className="st-new glass-widget">
                <Face name={trimmed} colors={colors} size={52} radius={18} />
                <label className="st-name" data-missing={!trimmed || undefined}>
                  <span className="sr-only">{T.nameLabel}</span>
                  <input
                    value={name}
                    maxLength={20}
                    placeholder={T.nameLabel}
                    onChange={(e) => {
                      setTyped(true);
                      setName(e.target.value);
                    }}
                  />
                  <small>
                    {!trimmed
                      ? T.nameNeeded
                      : typed || !nameFrom
                        ? T.nameLabel
                        : nameFrom === "title"
                          ? T.nameFromFile
                          : T.nameFromTalk}
                  </small>
                </label>
              </div>
              <LineList
                title={T.groupNewCharacter}
                rows={rows.character}
                onChange={rowChanger(setRows, "character")}
              />
            </section>
            <section className="it-group">
              <div className="it-group-head">
                <h3>{T.groupMe}</h3>
              </div>
              <div className="st-me glass-widget">
                {persona ? (
                  <button
                    type="button"
                    className="st-me-line"
                    aria-expanded={pickingMe}
                    onClick={() => setPickingMe((v) => !v)}
                  >
                    <Face
                      name={persona.name}
                      colors={PERSONA_TINT}
                      size={36}
                      radius={12}
                      photo={persona.photoId}
                    />
                    <b>{persona.name}</b>
                    <span>{T.changeMe} ›</span>
                  </button>
                ) : (
                  <p className="it-note">{T.noPersona}</p>
                )}
                {pickingMe &&
                  personas
                    .filter((p) => p.id !== persona?.id)
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="st-me-line"
                        onClick={() => {
                          setPersonaId(p.id);
                          setPickingMe(false);
                        }}
                      >
                        <Face
                          name={p.name}
                          colors={PERSONA_TINT}
                          size={36}
                          radius={12}
                          photo={p.photoId}
                        />
                        <b>{p.name}</b>
                      </button>
                    ))}
              </div>
            </section>
          </>
        ),
        foot: (picked) => {
          const ok = !!trimmed && !!persona;
          return (
            <>
              <button
                type="button"
                className="it-main pf-press"
                disabled={!ok}
                onClick={() => create(picked)}
              >
                {T.create(trimmed, meName)}
              </button>
              <p className="st-foot-note">
                {!persona ? T.noPersona : trimmed ? T.createNote : T.createNeedsName}
              </p>
            </>
          );
        },
      }}
    />
  );
}
