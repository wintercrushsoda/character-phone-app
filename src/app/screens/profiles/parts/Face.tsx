import { phoneColorVars } from "@app/theme";
import { Avatar } from "@app/ui";
import type { PhoneColors } from "@core/types";

/** 나(페르소나)는 폰 색이 없어서 무채색 사진 칸 (bg = 글자 색, soft = 바탕) */
export const PERSONA_TINT: PhoneColors = {
  bg: "#F4F1F3",
  c1: "#4A4452",
  c2: "#26232C",
  soft: "#5C5866",
};

/** 아직 어느 폰에도 없는 캐릭터의 사진 칸 */
export const NO_PHONE_TINT: PhoneColors = {
  bg: "#3A3640",
  c1: "#4A4452",
  c2: "#26232C",
  soft: "#D9D4DC",
};

/** 사진 자리 (공용 Avatar를 그 색으로 칠한다) */
export function Face({
  name,
  colors,
  size,
  radius,
  photo,
}: {
  name: string;
  colors: PhoneColors;
  size: number;
  radius: number;
  /** 프로필 사진 번호 (시안 H4) */
  photo?: string | null;
}) {
  return (
    <span style={{ ...phoneColorVars(colors), display: "flex" }}>
      <Avatar name={name || " "} size={size} radius={radius} photo={photo} />
    </span>
  );
}

/** 페어 사진: 캐릭터 위에 나를 겹친다 */
export function PairFaces({
  character,
  persona,
  colors,
  size = 42,
  characterPhoto,
  personaPhoto,
}: {
  character: string;
  persona: string;
  colors: PhoneColors;
  size?: number;
  characterPhoto?: string | null;
  personaPhoto?: string | null;
}) {
  const small = Math.round(size * 0.62);
  return (
    <span className="pf-pair" aria-hidden="true" style={{ width: size + 8, height: size + 8 }}>
      <Face
        name={character}
        colors={colors}
        size={size}
        radius={Math.round(size * 0.36)}
        photo={characterPhoto}
      />
      <Face
        name={persona}
        colors={PERSONA_TINT}
        size={small}
        radius={Math.round(small * 0.38)}
        photo={personaPhoto}
      />
    </span>
  );
}
