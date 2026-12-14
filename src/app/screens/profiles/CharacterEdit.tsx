import {
  characterHref,
  navigate,
  profilesHref,
  useAccountData,
  useActions,
  useNow,
} from "@app/state";
import { phoneColorVars } from "@app/theme";
import { useToast } from "@app/ui";
import { colorsOfCharacter, pairLinksOfCharacter, speechLines } from "@core/profiles";
import type { CharacterId } from "@core/types";
import { useState } from "react";
import { COPY } from "./copy";
import { PersonForm, type PersonText } from "./PersonForm";
import { NO_PHONE_TINT } from "./parts/Face";
import { Section, Segmented, TextArea } from "./parts/Fields";
import { Missing } from "./parts/Page";

const C = COPY.character;
const TEXT: PersonText = {
  ...C,
  pairsTitle: C.pairs,
  pairsHint: C.pairsHint,
};

/** 캐릭터 편집 (시안 H1, M-01). id가 "new"면 새 캐릭터 만들기 */
export function CharacterEdit({ id }: { id: string }) {
  const data = useAccountData();
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  const [view, setView] = useState<"text" | "bubbles">("text");
  if (!data) return null;

  const isNew = id === "new";
  const character = data.characters.find((c) => c.id === id);
  if (!isNew && !character) {
    return <Missing backLabel={C.back} onBack={() => navigate(profilesHref)} />;
  }
  const colors = character
    ? (colorsOfCharacter(data, character.id) ?? NO_PHONE_TINT)
    : NO_PHONE_TINT;

  return (
    <PersonForm
      kind="character"
      text={TEXT}
      isNew={isNew}
      tint={colors}
      listHref={profilesHref}
      links={character ? pairLinksOfCharacter(data, character.id, now) : []}
      saved={{
        name: character?.name ?? "",
        photoId: character?.photoId ?? null,
        profile: character?.profile ?? "",
        speechExamples: character?.speechExamples ?? "",
      }}
      onSave={(d) => {
        const saved = actions.saveCharacter({ ...d, id: character?.id });
        if (isNew) {
          toast(COPY.created(d.name));
          navigate(characterHref(saved), { replace: true });
        } else toast(COPY.saved);
      }}
      onDelete={() => (character ? actions.deleteCharacter(character.id as CharacterId) : false)}
      extra={(draft, set) => {
        const lines = speechLines(draft.speechExamples);
        return (
          <Section
            title={C.speech}
            hint={C.speechHint}
            aside={
              <Segmented
                small
                label={C.speechView}
                value={view}
                onPick={setView}
                options={[
                  ["text", C.asText],
                  ["bubbles", C.asBubbles],
                ]}
              />
            }
          >
            {view === "text" ? (
              <TextArea
                label={C.speech}
                value={draft.speechExamples}
                height={128}
                placeholder={C.speechPlaceholder}
                onChange={(v) => set("speechExamples", v)}
              />
            ) : (
              // 실제 대화방에서 보일 모습: 이 캐릭터 폰 색 위에 메신저와 같은 말풍선
              <div className="pf-stage chat-theme scheme-dark" style={phoneColorVars(colors)}>
                {lines.length ? (
                  lines.map((line, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: 같은 말이 두 번 있을 수 있어 순서로 구분한다
                    <span key={i} className="pf-bubble">
                      {line}
                    </span>
                  ))
                ) : (
                  <span className="pf-stage-empty">{C.bubblesEmpty}</span>
                )}
              </div>
            )}
          </Section>
        );
      }}
    />
  );
}
