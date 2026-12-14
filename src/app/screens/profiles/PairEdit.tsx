import {
  characterHref,
  goBack,
  homeHref,
  navigate,
  personaHref,
  useAccountData,
  useActions,
  useNow,
} from "@app/state";
import { phoneColorVars } from "@app/theme";
import { downloadText, Icon, useToast } from "@app/ui";
import { actsOn } from "@core/acts";
import { exportText, messagesOf, roomsOf } from "@core/chat";
import { colorsOfCharacter, DEFAULT_QUIET, hourLabel, phoneOfPair } from "@core/profiles";
import { daysTogether, formatFullDate } from "@core/summary";
import type { AccountData, InitiativeLevel, Pair } from "@core/types";
import { PushPairCard } from "../push";
import { COPY } from "./copy";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "./parts/Face";
import { Section, Segmented, TextArea, TextField } from "./parts/Fields";
import { ImportEntry, useImportTalk } from "./parts/ImportEntry";
import { ImportTalk } from "./parts/ImportTalk";
import { Missing, Page, SaveButton } from "./parts/Page";
import { Sheet, type SheetAction } from "./parts/Sheet";
import { useEditor } from "./useEditor";

const T = COPY.pair;
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const quick = import.meta.env.MODE === "quick";

/** 날짜 칸(input type=date)의 "2026-05-12" ↔ 그날 낮 12시 (시간대가 바뀌어도 날짜가 밀리지 않게) */
const toDateInput = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fromDateInput = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return y && m && d ? new Date(y, m - 1, d, 12).getTime() : null;
};

/** 페어 편집 (시안 H3, M-03 · I-01 · I-02). 새 페어 만들기는 폰에 페어 담기(M-04)에서 */
export function PairEdit({ id }: { id: string }) {
  const data = useAccountData();
  if (!data) return null;
  const pair = data.pairs.find((p) => p.id === id);
  if (!pair) return <Missing backLabel={T.back} onBack={() => goBack(homeHref)} />;
  return <PairForm data={data} pair={pair} />;
}

function PairForm({ data, pair }: { data: AccountData; pair: Pair }) {
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  const saved = {
    characterId: pair.characterId,
    personaId: pair.personaId,
    relationship: pair.relationship,
    memory: pair.memory,
    greeting: pair.greeting,
    initiative: pair.initiative,
    quietFrom: pair.quietHours?.from ?? -1,
    quietTo: pair.quietHours?.to ?? -1,
    acts: actsOn(pair),
    startedAt: pair.startedAt,
  };
  const { draft, set, dirty, sheet, setSheet, close, guard } = useEditor(saved);

  const character = data.characters.find((c) => c.id === draft.characterId);
  const persona = data.personas.find((p) => p.id === draft.personaId);
  const charName = character?.name ?? "";
  const meName = persona?.name ?? "";
  const title = `${charName} × ${meName}`;
  const phone = phoneOfPair(data, pair.id);
  const rooms = roomsOf(data, pair.id);
  const charColors = phone?.colors ?? colorsOfCharacter(data, draft.characterId) ?? NO_PHONE_TINT;
  const talks = draft.initiative !== "off";
  const quietOn = draft.quietFrom >= 0;
  // 다른 곳 대화 가져오기 (시안 I1·I2)
  const imp = useImportTalk({
    pair,
    character,
    now: { relationship: draft.relationship, memory: draft.memory },
    setText: (next) => {
      set("relationship", next.relationship);
      set("memory", next.memory);
    },
  });

  const save = () => {
    actions.savePair({
      ...pair,
      characterId: draft.characterId,
      personaId: draft.personaId,
      relationship: draft.relationship,
      memory: draft.memory,
      greeting: draft.greeting,
      initiative: draft.initiative,
      quietHours: quietOn ? { from: draft.quietFrom, to: draft.quietTo } : null,
      actions: draft.acts,
      startedAt: draft.startedAt,
    });
    toast(COPY.saved);
  };

  const pickFrom = (
    sheetTitle: string,
    body: string,
    list: { id: string; name: string }[],
    current: string,
    onPick: (id: string) => void,
    newLabel: string,
    newHref: string,
  ) =>
    setSheet({
      title: sheetTitle,
      body,
      actions: [
        ...list.map(
          (x): SheetAction => ({
            label: x.name,
            tone: x.id === current ? "main" : "plain",
            onPick: () => {
              onPick(x.id);
              close();
            },
          }),
        ),
        {
          label: newLabel,
          tone: "plain",
          onPick: () => {
            close();
            guard(() => navigate(newHref));
          },
        },
      ],
    });

  const exportAll = () => {
    for (const room of rooms) {
      const text = exportText(messagesOf(data, room.id), {
        me: meName,
        character: charName,
        photo: T.photo,
      });
      downloadText(T.roomFile(title, T.roomName(room.title)), text);
    }
    toast(T.exported);
  };

  const askDelete = () =>
    setSheet({
      title: T.confirmTitle(title),
      body: T.confirmBody(rooms.length, charName, meName),
      actions: [
        { label: T.exportFirst, tone: "main", onPick: exportAll },
        {
          label: COPY.remove,
          tone: "danger",
          onPick: () => {
            close();
            actions.deletePair(pair.id);
            toast(T.deleted);
            goBack(homeHref);
          },
        },
        { label: COPY.cancel, tone: "plain", onPick: close },
      ],
    });

  return (
    <Page
      title={T.title}
      backLabel={T.back}
      onBack={() => guard(() => goBack(homeHref))}
      action={<SaveButton label={COPY.save} on={dirty} onSave={save} />}
      sheet={
        sheet ? (
          <Sheet spec={sheet} onClose={close} />
        ) : imp.open ? (
          <ImportTalk
            target={`pair:${pair.id}`}
            character={charName}
            me={meName}
            colors={charColors}
            onPut={imp.put}
            onClose={() => imp.setOpen(false)}
          />
        ) : null
      }
    >
      {/* 누구와 누구: 사진을 눌러 바꾼다 */}
      <div className="pf-hero">
        <div className="pf-duo">
          <button
            type="button"
            className="pf-duo-btn pf-press"
            aria-label={T.swapCharacter(charName)}
            onClick={() =>
              pickFrom(
                T.pickCharacter,
                T.pickCharacterBody,
                data.characters,
                draft.characterId,
                (v) => set("characterId", v as Pair["characterId"]),
                T.newCharacter,
                characterHref("new"),
              )
            }
          >
            <Face
              name={charName}
              colors={charColors}
              size={84}
              radius={28}
              photo={character?.photoId}
            />
            <span className="pf-badge pf-badge--small" aria-hidden="true">
              <Icon name="swap" size={14} stroke={2.2} />
            </span>
          </button>
          <span aria-hidden="true">×</span>
          <button
            type="button"
            className="pf-duo-btn pf-press"
            aria-label={T.swapPersona(meName)}
            onClick={() =>
              pickFrom(
                T.pickPersona,
                T.pickPersonaBody,
                data.personas,
                draft.personaId,
                (v) => set("personaId", v as Pair["personaId"]),
                T.newPersona,
                personaHref("new"),
              )
            }
          >
            <Face
              name={meName}
              colors={PERSONA_TINT}
              size={84}
              radius={28}
              photo={persona?.photoId}
            />
            <span className="pf-badge pf-badge--small" aria-hidden="true">
              <Icon name="swap" size={14} stroke={2.2} />
            </span>
          </button>
        </div>
        <p className="pf-hero-title">{title}</p>
        <p className="pf-hero-sub">{T.sub(phone?.name ?? null, rooms.length)}</p>
      </div>

      {/* 둘의 이야기 (폰 색: 대화 가져오기의 포인트 색) */}
      <div style={{ ...phoneColorVars(charColors), display: "contents" }}>
        <Section far title={T.relationship} hint={T.relationshipHint}>
          <TextArea
            label={T.relationship}
            value={draft.relationship}
            height={104}
            placeholder={T.relationshipPlaceholder}
            flash={imp.flash.relationship}
            onChange={(v) => set("relationship", v)}
          />
        </Section>
        <Section title={T.memory}>
          <TextArea
            label={T.memory}
            value={draft.memory}
            height={124}
            placeholder={T.memoryPlaceholder}
            flash={imp.flash.memory}
            onChange={(v) => set("memory", v)}
          />
          <p className="pf-hint">{T.memoryHint}</p>
          <ImportEntry onOpen={() => imp.setOpen(true)} notice={imp.notice} />
        </Section>
      </div>
      <section className="pf-section">
        <TextField
          label={T.greeting}
          value={draft.greeting}
          placeholder={T.greetingPlaceholder}
          onChange={(v) => set("greeting", v)}
        />
        <p className="pf-hint">{T.greetingHint}</p>
      </section>

      {/* 행동 묘사 (C-14): 스위치 + 대화방에서 어떻게 보이는지 미리 보기 */}
      <section className="pf-section">
        <div className="pf-acts glass-widget">
          <button
            type="button"
            className="pf-switch-row"
            role="switch"
            aria-checked={draft.acts}
            onClick={() => set("acts", !draft.acts)}
          >
            <Icon name="acts" size={20} stroke={1.7} />
            <span>{T.acts}</span>
            <span className="pf-switch" data-on={draft.acts} aria-hidden="true" />
          </button>
          <div
            className="pf-acts-preview scheme-dark"
            role="img"
            aria-label={T.actsPreviewLabel(draft.acts)}
            style={{ background: charColors.bg }}
          >
            <Face
              name={charName}
              colors={charColors}
              size={28}
              radius={10}
              photo={character?.photoId}
            />
            <span className="pf-acts-bubble">
              {draft.acts && <em className="pf-acts-act">{T.actsPreviewAct}</em>}
              {T.actsPreviewSay}
            </span>
          </div>
        </div>
        <p className="pf-hint">{T.actsHint(draft.acts)}</p>
      </section>

      {/* 먼저 톡 */}
      <Section far title={T.initiative} hint={quick ? T.quickNote : undefined}>
        <Segmented
          label={T.initiative}
          value={draft.initiative}
          onPick={(v: InitiativeLevel) => set("initiative", v)}
          options={T.initiativeLevels}
        />
        <p className="pf-hint">{T.initiativeHints[draft.initiative]}</p>
        {/* 알림 권하기 (I-06, 시안 F1 장면 1·3) */}
        {talks && <PushPairCard name={charName} />}
        <div className="pf-quiet glass-widget" data-off={!talks}>
          <button
            type="button"
            className="pf-switch-row"
            role="switch"
            aria-checked={quietOn}
            disabled={!talks}
            onClick={() => {
              set("quietFrom", quietOn ? -1 : DEFAULT_QUIET.from);
              set("quietTo", quietOn ? -1 : DEFAULT_QUIET.to);
            }}
          >
            <Icon name="moon" size={20} stroke={1.7} />
            <span>{T.quiet}</span>
            <span className="pf-switch" data-on={quietOn} aria-hidden="true" />
          </button>
          {quietOn && (
            <div className="pf-hours">
              <HourSelect
                label={T.quietFrom}
                value={draft.quietFrom}
                disabled={!talks}
                onChange={(h) => set("quietFrom", h)}
              />
              <span>{T.from}</span>
              <HourSelect
                label={T.quietTo}
                value={draft.quietTo}
                disabled={!talks}
                onChange={(h) => set("quietTo", h)}
              />
              <span>{T.to}</span>
            </div>
          )}
        </div>
      </Section>

      {/* 기념일: 잠금화면 D+가 여기서 센다 */}
      <Section far title={T.anniversary} hint={T.anniversaryHint}>
        <label className="pf-box pf-date glass-widget">
          <span>{T.startedAt}</span>
          <span className="pf-date-value num">
            <b>{formatFullDate(draft.startedAt)}</b>
            <small>{T.dday(daysTogether(draft.startedAt, now))}</small>
          </span>
          <Icon name="chevronRight" size={18} stroke={1.8} color="var(--text-3)" />
          <input
            type="date"
            aria-label={T.startedAt}
            value={toDateInput(draft.startedAt)}
            max={toDateInput(now)}
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => {
              const t = fromDateInput(e.target.value);
              if (t !== null) set("startedAt", t);
            }}
          />
        </label>
      </Section>

      <div className="pf-danger-wrap">
        <button type="button" className="pf-danger" onClick={askDelete}>
          {T.delete}
        </button>
      </div>
    </Page>
  );
}

function HourSelect({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled: boolean;
  onChange: (hour: number) => void;
}) {
  return (
    <select
      className="pf-hour"
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {HOURS.map((h) => (
        <option key={h} value={h}>
          {hourLabel(h)}
        </option>
      ))}
    </select>
  );
}
