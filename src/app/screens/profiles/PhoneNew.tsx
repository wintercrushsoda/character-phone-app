import {
  characterHref,
  goBack,
  homeHref,
  navigate,
  openChatNext,
  personaHref,
  phoneHref,
  phonePairsHref,
  useAccountData,
  useActions,
  useNow,
} from "@app/state";
import { phoneColorVars } from "@app/theme";
import { useToast } from "@app/ui";
import { colorsOfCharacter, PHONE_PALETTES, paletteOf, samePairs } from "@core/profiles";
import { daysTogether, formatClock, formatLongDate } from "@core/summary";
import type {
  AccountData,
  CharacterId,
  PairId,
  PersonaId,
  PhoneColors,
  PhoneId,
} from "@core/types";
import { useCallback, useRef, useState } from "react";
import { focusPhoneNext } from "../phones/PhonesScreen";
import { COPY } from "./copy";
import { EmptyFace } from "./PairNew";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "./parts/Face";
import { Section, TextField } from "./parts/Fields";
import { useOpenRequest } from "./parts/importSession";
import { ListSheet } from "./parts/ListSheet";
import { Page, SaveButton } from "./parts/Page";
import { Sheet, type SheetSpec } from "./parts/Sheet";
import { StartChoice, StartFromTalk } from "./parts/StartFromTalk";

const T = COPY.phoneNew;
const P = COPY.pair;
const INK = PHONE_PALETTES[PHONE_PALETTES.length - 1]?.colors as PhoneColors;
const firstLine = (text: string) => text.trim().split("\n")[0]?.trim() ?? "";

/** 새 폰: 첫 페어(캐릭터 × 나) · 이름 · 색 (시안 J3, M-04). 폰 관리 → 새 폰 → 만들기 */
export function PhoneNew() {
  const data = useAccountData();
  if (!data) return null;
  return <PhoneNewForm data={data} />;
}

function PhoneNewForm({ data }: { data: AccountData }) {
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  const [characterId, setCharacterId] = useState("");
  const [personaId, setPersonaId] = useState("");
  const [name, setName] = useState("");
  /** 직접 고른 색. 비어 있으면 캐릭터 색을 따라간다 */
  const [paletteId, setPaletteId] = useState("");
  /** 같은 캐릭터 × 나 페어가 있으면 그걸 담을지 (아니면 새로 만든다) */
  const [reuse, setReuse] = useState(true);
  const [picking, setPicking] = useState<"character" | "persona" | null>(null);
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const [made, setMade] = useState<{ id: PhoneId; reused: boolean } | null>(null);
  /** 대화 파일로 시작하기 창 (시안 N1·N2). 만든 폰 번호를 담아 둔다 */
  const [fromTalk, setFromTalk] = useState(false);
  // 진행 알약·끝남 배너를 누르면 대화 파일로 시작 창을 다시 연다 (시안 I3·I4)
  const openFromTalk = useCallback(() => setFromTalk(true), []);
  useOpenRequest("new:phone", openFromTalk);
  const talkPhone = useRef<PhoneId | null>(null);

  const character = data.characters.find((c) => c.id === characterId);
  const persona = data.personas.find((p) => p.id === personaId);
  const ready = !!character && !!persona;
  const charColors = (id: string) => colorsOfCharacter(data, id as CharacterId);
  const picked = PHONE_PALETTES.find((p) => p.id === paletteId);
  const colors =
    picked?.colors ??
    (character ? (charColors(character.id) ?? PHONE_PALETTES[0]?.colors) : INK) ??
    INK;
  const currentPalette = paletteId || paletteOf(colors) || "";
  const colorLabel = PHONE_PALETTES.find((p) => p.id === currentPalette)?.label ?? T.charColor;
  const phoneName = name.trim() || (character ? T.defaultName(character.name) : "");
  const canMake = ready && !!phoneName && !made;
  const existing = ready ? samePairs(data, characterId, personaId)[0] : undefined;
  const reusing = !!existing && reuse;
  const title = ready ? `${character.name} × ${persona.name}` : "";
  const dirty = !!(characterId || personaId || name || paletteId);
  const close = () => setSheet(null);

  const leave = () => {
    if (!dirty) return goBack(homeHref);
    setSheet({
      title: T.leaveTitle,
      body: T.leaveBody,
      actions: [
        { label: T.keep, tone: "main", onPick: close },
        {
          label: COPY.leave.go,
          tone: "danger",
          onPick: () => {
            close();
            goBack(homeHref);
          },
        },
      ],
    });
  };

  const make = () => {
    if (!character) return toast(COPY.pairNew.needCharacter);
    if (!persona) return toast(COPY.pairNew.needPersona);
    if (!phoneName) return toast(T.needName);
    const id = actions.createPhone({
      name: phoneName,
      carrier: "",
      colors,
      ...(reusing && existing
        ? { pairId: existing.id }
        : { newPair: { characterId: character.id, personaId: persona.id as PersonaId } }),
    });
    // 폰 관리로 돌아가면 새 폰이 가운데에 오게
    focusPhoneNext(data.phones.length);
    setMade({ id, reused: reusing });
  };

  const madeSheet: SheetSpec | null = made && {
    title: T.madeTitle(phoneName),
    body: T.madeBody(title, made.reused),
    actions: [
      {
        label: T.openPhone,
        tone: "main",
        onPick: () => navigate(phoneHref(made.id), { replace: true }),
      },
      { label: T.toPhones, tone: "plain", onPick: () => goBack(homeHref) },
    ],
  };

  const pickSheet =
    picking &&
    (picking === "character" ? (
      <ListSheet
        title={COPY.pairNew.pickCharacter}
        radio
        rows={data.characters.map((c) => ({
          key: c.id,
          face: (
            <Face
              name={c.name}
              colors={charColors(c.id) ?? NO_PHONE_TINT}
              size={40}
              radius={14}
              photo={c.photoId}
            />
          ),
          name: c.name,
          sub: firstLine(c.profile) || COPY.noNote,
          checked: c.id === characterId,
          end: "check",
          onPick: () => {
            setCharacterId(c.id);
            setReuse(true);
            setPicking(personaId ? null : "persona");
          },
        }))}
        extra={{ label: P.newCharacter, onPick: () => navigate(characterHref("new")) }}
        onClose={() => setPicking(null)}
      />
    ) : (
      <ListSheet
        title={COPY.pairNew.pickPersona}
        radio
        rows={data.personas.map((p) => ({
          key: p.id,
          face: (
            <Face name={p.name} colors={PERSONA_TINT} size={40} radius={14} photo={p.photoId} />
          ),
          name: p.name,
          sub: firstLine(p.profile) || COPY.noNote,
          checked: p.id === personaId,
          end: "check",
          onPick: () => {
            setPersonaId(p.id);
            setReuse(true);
            setPicking(null);
          },
        }))}
        extra={{ label: P.newPersona, onPick: () => navigate(personaHref("new")) }}
        onClose={() => setPicking(null)}
      />
    ));

  const pairHint = !ready
    ? T.hintEmpty
    : reusing && existing
      ? T.hintReuse(title, daysTogether(existing.startedAt, now))
      : existing
        ? T.hintAnother(title)
        : T.hintNew(title);

  return (
    <Page
      title={T.title}
      backLabel={T.back}
      onBack={leave}
      colors={colors}
      action={<SaveButton label={COPY.create} on={canMake} onSave={make} />}
      sheet={
        fromTalk ? (
          <StartFromTalk
            target={"new:phone"}
            colors={colors}
            makePair={({ characterName, ...pair }) => {
              const id = actions.createPhone({
                name: name.trim() || T.defaultName(characterName),
                carrier: "",
                colors,
                newPair: pair,
              });
              focusPhoneNext(data.phones.length);
              talkPhone.current = id;
              return actions.firstPairOf(id) as PairId;
            }}
            onClose={() => setFromTalk(false)}
            onDone={(result, next) => {
              const id = talkPhone.current;
              if (!id) return goBack(homeHref);
              if (next === "chat") openChatNext(id, result.pairId);
              navigate(next === "chat" ? phoneHref(id) : phonePairsHref(id), { replace: true });
            }}
          />
        ) : madeSheet ? (
          <Sheet spec={madeSheet} onClose={() => goBack(homeHref)} />
        ) : sheet ? (
          <Sheet spec={sheet} onClose={close} />
        ) : (
          pickSheet || null
        )
      }
    >
      {/* 미리 보기: 잠금화면을 줄인 것 */}
      <div className="pf-hero">
        <div className="pf-mini scheme-dark" aria-hidden="true">
          <div className="pf-mini-blobs">
            <span />
            <span />
          </div>
          <div className="pf-mini-status">
            <span />
            <span className="num">100%</span>
          </div>
          <div className="pf-mini-clock">
            <small>{formatLongDate(now)}</small>
            <b className="num">{formatClock(now)}</b>
          </div>
          <div className="pf-mini-widget">
            <small>{title || T.firstPair}</small>
            <b className="num">
              {!ready
                ? "—"
                : reusing && existing
                  ? P.dday(daysTogether(existing.startedAt, now))
                  : COPY.pairNew.laterStartedValue}
            </b>
          </div>
          <span className="pf-mini-bar" />
        </div>
        <p className="pf-hero-title pf-hero-title--phone">{phoneName || T.newPhone}</p>
        <p className="pf-hero-sub">{T.nameUnder}</p>
      </div>

      {!character && (
        <StartChoice
          colors={colors}
          onFile={() => setFromTalk(true)}
          onSelf={() => setPicking("character")}
        />
      )}

      {/* 첫 페어: 캐릭터와 나 */}
      <Section far title={T.firstPair} hint={pairHint}>
        <div className="pf-card glass-widget">
          <button type="button" className="pf-pick-line" onClick={() => setPicking("character")}>
            {character ? (
              <Face
                name={character.name}
                colors={charColors(character.id) ?? NO_PHONE_TINT}
                size={36}
                radius={12}
                photo={character.photoId}
              />
            ) : (
              <EmptyFace size={36} radius={12} />
            )}
            <span>{T.character}</span>
            <b data-empty={!character}>{character?.name ?? T.choose}</b>
          </button>
          <button type="button" className="pf-pick-line" onClick={() => setPicking("persona")}>
            {persona ? (
              <Face
                name={persona.name}
                colors={PERSONA_TINT}
                size={36}
                radius={12}
                photo={persona.photoId}
              />
            ) : (
              <EmptyFace size={36} radius={12} />
            )}
            <span>{T.persona}</span>
            <b data-empty={!persona}>{persona?.name ?? T.choose}</b>
          </button>
        </div>
      </Section>
      {existing && (
        <div style={{ marginTop: 8 }}>
          <button type="button" className="pf-small-btn" onClick={() => setReuse((v) => !v)}>
            {reuse ? T.makeAnother : T.reuse}
          </button>
        </div>
      )}

      <section className="pf-section">
        <TextField
          label={T.name}
          value={name}
          maxLength={12}
          placeholder={character ? T.defaultName(character.name) : T.namePlaceholder}
          onChange={setName}
        />
      </section>

      {/* 색: 폰 분위기 전체를 정한다 */}
      <Section far title={T.color(colorLabel)} hint={paletteId ? T.colorHint : T.colorHintAuto}>
        <div className="pf-swatches" role="radiogroup" aria-label={T.colorLabel}>
          {PHONE_PALETTES.map((p) => (
            // biome-ignore lint/a11y/useSemanticElements: 색 동그라미는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
            <button
              key={p.id}
              type="button"
              role="radio"
              className="pf-swatch"
              aria-checked={p.id === currentPalette}
              aria-label={p.label}
              style={phoneColorVars(p.colors)}
              onClick={() => setPaletteId(p.id)}
            />
          ))}
        </div>
      </Section>
    </Page>
  );
}
