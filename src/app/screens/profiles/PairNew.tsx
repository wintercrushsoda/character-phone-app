import { guideTookPair, guideWaitsPair } from "@app/guide";
import {
  characterHref,
  goBack,
  guideHref,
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
import { Icon, useToast } from "@app/ui";
import { colorsOfCharacter, samePairs } from "@core/profiles";
import { daysTogether } from "@core/summary";
import type { AccountData, CharacterId, PairId, PersonaId, Phone } from "@core/types";
import { useCallback, useState } from "react";
import { COPY } from "./copy";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "./parts/Face";
import { Section, TextArea, TextField } from "./parts/Fields";
import { useOpenRequest } from "./parts/importSession";
import { ListSheet } from "./parts/ListSheet";
import { Missing, Page, SaveButton } from "./parts/Page";
import { Sheet, type SheetSpec } from "./parts/Sheet";
import { StartChoice, StartFromTalk } from "./parts/StartFromTalk";

const T = COPY.pairNew;
const P = COPY.pair;

/** 새 페어를 만들어 이 폰에 담는다 (시안 J2, M-03 · M-04). 폰의 페어 → 페어 담기 → 새 페어 만들기 */
export function PairNew({ phoneId }: { phoneId: string }) {
  const data = useAccountData();
  if (!data) return null;
  const phone = data.phones.find((p) => p.id === phoneId);
  if (!phone) return <Missing backLabel={T.back} onBack={() => goBack(homeHref)} />;
  return <PairNewForm data={data} phone={phone} />;
}

const firstLine = (text: string) => text.trim().split("\n")[0]?.trim() ?? "";

function PairNewForm({ data, phone }: { data: AccountData; phone: Phone }) {
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  const [characterId, setCharacterId] = useState("");
  const [personaId, setPersonaId] = useState("");
  const [relationship, setRelationship] = useState("");
  const [greeting, setGreeting] = useState("");
  // 길잡이에서 "직접 고르고 쓰기"로 왔으면 두 카드를 다시 묻지 않고 캐릭터 고르기부터 연다
  const [picking, setPicking] = useState<"character" | "persona" | null>(() =>
    guideWaitsPair() ? "character" : null,
  );
  const [sheet, setSheet] = useState<SheetSpec | null>(null);
  const [madeId, setMadeId] = useState<PairId | null>(null);
  /** 대화 파일로 시작하기 창 (시안 N1·N2) */
  const [fromTalk, setFromTalk] = useState(false);
  // 진행 알약·끝남 배너를 누르면 대화 파일로 시작 창을 다시 연다 (시안 I3·I4)
  const openFromTalk = useCallback(() => setFromTalk(true), []);
  useOpenRequest(`new:pair:${phone.id}`, openFromTalk);

  const character = data.characters.find((c) => c.id === characterId);
  const persona = data.personas.find((p) => p.id === personaId);
  const ready = !!character && !!persona;
  const dirty = !!(characterId || personaId || relationship || greeting);
  const title = T.placeholderTitle(character?.name ?? "", persona?.name ?? "");
  const existing = ready ? samePairs(data, characterId, personaId)[0] : undefined;
  const existingHere = existing ? phone.pairIds.includes(existing.id) : false;
  const charTint = (id: string) => colorsOfCharacter(data, id as CharacterId) ?? NO_PHONE_TINT;
  const toList = () => goBack(phonePairsHref(phone.id));
  const close = () => setSheet(null);

  const leave = () => {
    if (!dirty) return toList();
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
            toList();
          },
        },
      ],
    });
  };

  const make = () => {
    if (!character) return toast(T.needCharacter);
    if (!persona) return toast(T.needPersona);
    const pairId = actions.createPair(phone.id, {
      characterId: character.id,
      personaId: persona.id,
      relationship,
      greeting,
    });
    // 길잡이 ② "직접 고르고 쓰기"로 왔으면 만든 뒤 길잡이로 돌아간다 (시안 W1·W2)
    // 고르기 창이 닫히며 기록 칸을 거두는 중일 수 있어 바꾸기(replace) 대신 새 칸으로 간다
    if (guideTookPair(pairId)) return navigate(guideHref);
    setMadeId(pairId);
  };

  // 만든 뒤: 대화를 바로 시작하거나 목록으로 (이 서랍은 닫아도 목록으로 간다)
  const madeSheet: SheetSpec | null = madeId && {
    title: T.madeTitle(title),
    body: T.madeBody(phone.name, !!greeting.trim()),
    actions: [
      {
        label: T.startChat,
        tone: "main",
        onPick: () => {
          openChatNext(phone.id, madeId);
          navigate(phoneHref(phone.id), { replace: true });
        },
      },
      { label: T.toList, tone: "plain", onPick: toList },
    ],
  };

  const pickSheet =
    picking &&
    (picking === "character" ? (
      <ListSheet
        title={T.pickCharacter}
        radio
        rows={data.characters.map((c) => ({
          key: c.id,
          face: (
            <Face name={c.name} colors={charTint(c.id)} size={40} radius={14} photo={c.photoId} />
          ),
          name: c.name,
          sub: firstLine(c.profile) || COPY.noNote,
          checked: c.id === characterId,
          end: "check",
          onPick: () => {
            setCharacterId(c.id);
            // 나를 아직 안 골랐으면 바로 나 고르기로 이어 준다
            setPicking(personaId ? null : "persona");
          },
        }))}
        extra={{ label: P.newCharacter, onPick: () => navigate(characterHref("new")) }}
        onClose={() => setPicking(null)}
      />
    ) : (
      <ListSheet
        title={T.pickPersona}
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
            setPersonaId(p.id as PersonaId);
            setPicking(null);
          },
        }))}
        extra={{ label: P.newPersona, onPick: () => navigate(personaHref("new")) }}
        onClose={() => setPicking(null)}
      />
    ));

  return (
    <Page
      title={T.title}
      backLabel={T.back}
      onBack={leave}
      action={<SaveButton label={COPY.create} on={ready && !madeId} onSave={make} />}
      sheet={
        fromTalk ? (
          <StartFromTalk
            target={`new:pair:${phone.id}`}
            colors={phone.colors}
            makePair={(f) => actions.createPair(phone.id, f)}
            onClose={() => setFromTalk(false)}
            onDone={(made, next) => {
              if (next !== "chat") return toList();
              openChatNext(phone.id, made.pairId);
              navigate(phoneHref(phone.id), { replace: true });
            }}
          />
        ) : madeSheet ? (
          <Sheet spec={madeSheet} onClose={toList} />
        ) : sheet ? (
          <Sheet spec={sheet} onClose={close} />
        ) : (
          pickSheet || null
        )
      }
    >
      {/* 누구와 누구: 사진을 눌러 고른다 */}
      <div className="pf-hero">
        <div className="pf-duo">
          <button
            type="button"
            className="pf-duo-btn pf-press"
            aria-label={character ? T.swapCharacter(character.name) : T.chooseCharacter}
            onClick={() => setPicking("character")}
          >
            {character ? (
              <Face
                name={character.name}
                colors={charTint(character.id)}
                size={84}
                radius={28}
                photo={character.photoId}
              />
            ) : (
              <EmptyFace size={84} radius={28} />
            )}
            {character && (
              <span className="pf-badge pf-badge--small" aria-hidden="true">
                <Icon name="swap" size={14} stroke={2.2} />
              </span>
            )}
          </button>
          <span aria-hidden="true">×</span>
          <button
            type="button"
            className="pf-duo-btn pf-press"
            aria-label={persona ? T.swapPersona(persona.name) : T.choosePersona}
            onClick={() => setPicking("persona")}
          >
            {persona ? (
              <Face
                name={persona.name}
                colors={PERSONA_TINT}
                size={84}
                radius={28}
                photo={persona.photoId}
              />
            ) : (
              <EmptyFace size={84} radius={28} />
            )}
            {persona && (
              <span className="pf-badge pf-badge--small" aria-hidden="true">
                <Icon name="swap" size={14} stroke={2.2} />
              </span>
            )}
          </button>
        </div>
        <p className="pf-hero-title">{title}</p>
        <p className="pf-hero-sub">
          {ready ? T.subReady : character ? T.subNeedPersona : T.subEmpty}
        </p>
        <span className="pf-chip" style={phoneColorVars(phone.colors)}>
          <span className="pf-chip-dot" aria-hidden="true" />
          {T.inPhone(phone.name)}
        </span>
      </div>

      {!character && (
        <StartChoice
          colors={phone.colors}
          onFile={() => setFromTalk(true)}
          onSelf={() => setPicking("character")}
        />
      )}

      {/* 같은 캐릭터 × 나 페어가 이미 있을 때 */}
      {existing && (
        <div className="pf-notice" role="note">
          <Icon name="info" size={20} stroke={1.8} />
          <span className="pf-notice-text">
            <span>
              {existingHere
                ? T.dupeHere(title)
                : T.dupe(
                    title,
                    daysTogether(existing.startedAt, now),
                    data.rooms.filter((r) => r.pairId === existing.id).length,
                  )}
            </span>
            {!existingHere && (
              <button
                type="button"
                className="pf-small-btn"
                onClick={() => {
                  actions.addPairToPhone(phone.id, existing.id);
                  toast(COPY.phonePairs.added(title));
                  toList();
                }}
              >
                {T.useExisting}
              </button>
            )}
          </span>
        </div>
      )}

      {/* 만들 때는 두 칸만. 나머지는 만든 뒤 페어 편집에서 */}
      <Section far title={P.relationship} hint={T.relationshipHint}>
        <TextArea
          label={P.relationship}
          value={relationship}
          height={104}
          placeholder={P.relationshipPlaceholder}
          onChange={setRelationship}
        />
      </Section>
      <section className="pf-section">
        <TextField
          label={P.greeting}
          value={greeting}
          placeholder={P.greetingPlaceholder}
          onChange={setGreeting}
        />
        <p className="pf-hint">{P.greetingHint}</p>
      </section>

      <div className="pf-later">
        <h2>{T.later}</h2>
        <ul>
          <li>
            <span>{T.laterMemory}</span>
            <span>{T.laterMemoryValue}</span>
          </li>
          <li>
            <span>{T.laterInitiative}</span>
            <span>{T.laterInitiativeValue}</span>
          </li>
          <li>
            <span>{T.laterStarted}</span>
            <span>{T.laterStartedValue}</span>
          </li>
        </ul>
      </div>
    </Page>
  );
}

/** 아직 고르지 않은 사진 자리 (+) */
export function EmptyFace({ size, radius }: { size: number; radius: number }) {
  return (
    <span className="pf-empty-face" style={{ width: size, height: size, borderRadius: radius }}>
      <Icon name="plus" size={Math.round(size * 0.34)} stroke={2} />
    </span>
  );
}
