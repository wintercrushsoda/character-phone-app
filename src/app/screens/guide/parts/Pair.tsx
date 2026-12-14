import { colorsOfCharacter } from "@core/profiles";
import { Face, NO_PHONE_TINT, PERSONA_TINT } from "../../profiles";
import type { GuideView } from "../useGuideView";

/** 캐릭터 얼굴 × 나 얼굴 (② 다 만든 카드 · ⑤ 준비 끝) */
export function PairFaces({ view: v, size }: { view: GuideView; size: number }) {
  const pair = v.pair;
  if (!pair) return null;
  const persona = v.data.personas.find((p) => p.id === pair.personaId);
  const radius = Math.round(size * 0.32);
  return (
    <span className="gd-faces" aria-hidden="true">
      <Face
        name={v.name}
        colors={colorsOfCharacter(v.data, pair.characterId) ?? NO_PHONE_TINT}
        size={size}
        radius={radius}
        photo={v.character?.photoId}
      />
      <span className="gd-x">×</span>
      <Face
        name={persona?.name ?? "나"}
        colors={PERSONA_TINT}
        size={size}
        radius={radius}
        photo={persona?.photoId}
      />
    </span>
  );
}
