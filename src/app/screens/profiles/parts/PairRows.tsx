import { Icon } from "@app/ui";
import type { PairLink } from "@core/profiles";
import { COPY } from "../copy";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "./Face";

/** "이 캐릭터가 있는 페어" 같은 페어 줄 목록. 누르면 그 페어 편집으로 */
export function PairRows({
  links,
  href,
  onOpen,
}: {
  links: PairLink[];
  href: (pairId: string) => string;
  onOpen: (link: PairLink) => void;
}) {
  return (
    <div className="pf-card glass-widget">
      {links.map((l) => (
        <a
          key={l.pairId}
          href={href(l.pairId)}
          className="pf-row"
          onClick={(e) => {
            e.preventDefault();
            onOpen(l);
          }}
        >
          <span className="pf-stack" aria-hidden="true">
            <Face
              name={l.characterName}
              colors={l.colors ?? NO_PHONE_TINT}
              size={36}
              radius={12}
              photo={l.characterPhoto}
            />
            <Face
              name={l.personaName}
              colors={PERSONA_TINT}
              size={32}
              radius={11}
              photo={l.personaPhoto}
            />
          </span>
          <span className="pf-row-text">
            <span className="pf-row-name">{l.title}</span>
            <span className="pf-row-sub">
              {[l.phoneName, COPY.pair.dday(l.days)].filter(Boolean).join(" · ")}
            </span>
          </span>
          <Icon name="chevronRight" size={18} stroke={1.8} color="var(--text-3)" />
        </a>
      ))}
    </div>
  );
}
