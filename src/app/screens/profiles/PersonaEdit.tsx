import {
  navigate,
  personaHref,
  profilesHref,
  useAccountData,
  useActions,
  useNow,
} from "@app/state";
import { useToast } from "@app/ui";
import { pairLinksOfPersona } from "@core/profiles";
import type { PersonaId } from "@core/types";
import { COPY } from "./copy";
import { PersonForm, type PersonText } from "./PersonForm";
import { PERSONA_TINT } from "./parts/Face";
import { Missing } from "./parts/Page";

const P = COPY.persona;

/** 나 편집 (시안 H2, M-02). id가 "new"면 새 나 만들기 */
export function PersonaEdit({ id }: { id: string }) {
  const data = useAccountData();
  const actions = useActions();
  const toast = useToast();
  const now = useNow();
  if (!data) return null;

  const isNew = id === "new";
  const persona = data.personas.find((p) => p.id === id);
  if (!isNew && !persona) {
    return <Missing backLabel={P.back} onBack={() => navigate(profilesHref)} />;
  }
  const links = persona ? pairLinksOfPersona(data, persona.id, now) : [];
  const text: PersonText = {
    ...P,
    blockedTitle: () => P.blockedTitle,
    pairsTitle: P.pairs(links.length),
    pairsHint: P.pairsHint,
  };

  return (
    <PersonForm
      kind="persona"
      text={text}
      isNew={isNew}
      tint={PERSONA_TINT}
      listHref={profilesHref}
      links={links}
      saved={{
        name: persona?.name ?? "",
        photoId: persona?.photoId ?? null,
        profile: persona?.profile ?? "",
      }}
      onSave={(d) => {
        const saved = actions.savePersona({ ...d, id: persona?.id });
        if (isNew) {
          toast(COPY.created(d.name));
          navigate(personaHref(saved), { replace: true });
        } else toast(COPY.saved);
      }}
      onDelete={() => (persona ? actions.deletePersona(persona.id as PersonaId) : false)}
    />
  );
}
