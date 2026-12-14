import type { PhoneColors } from "@core/types";
import { COPY } from "../copy";
import { Face, PERSONA_TINT } from "./Face";

/** 페어 줄에서 같이 보여 줄 상대 */
export interface PreviewPartner {
  name: string;
  photo: string | null;
  colors: PhoneColors;
}

/**
 * "이렇게 보여요" (시안 H4): 고른 사진이 실제로 쓰이는 자리를 작게 미리 보여 준다.
 * 캐릭터는 친구 목록 · 대화방 · 페어 줄, 나는 나 목록 · 페어 줄. 바탕은 그 폰의 색.
 */
export function PhotoPreview({
  kind,
  name,
  photo,
  tint,
  partner,
}: {
  kind: "character" | "persona";
  name: string;
  photo: string | null;
  /** 이 사람 사진 칸 색 */
  tint: PhoneColors;
  /** 첫 페어의 상대. 없으면 캐릭터는 "나"로, 나는 페어 줄을 뺀다 */
  partner: PreviewPartner | null;
}) {
  const shown = name.trim() || " ";
  const character = kind === "character";
  // 바탕: 캐릭터는 자기 폰 색, 나는 첫 페어가 담긴 폰 색
  const box = character ? tint.bg : (partner?.colors.bg ?? "#3A3640");
  const me = character
    ? (partner ?? { name: COPY.photo.me, photo: null, colors: PERSONA_TINT })
    : { name: shown, photo, colors: PERSONA_TINT };
  const them = character ? { name: shown, photo, colors: tint } : partner;

  return (
    <div className="pf-preview">
      <span className="pf-preview-title">{COPY.photo.previewTitle}</span>
      <div className="pf-preview-box scheme-dark" style={{ background: box }}>
        <span className="pf-preview-row">
          <Face name={shown} colors={tint} size={52} radius={16} photo={photo} />
          <span className="pf-preview-text">
            <span className="pf-preview-name">{shown}</span>
            <span className="pf-preview-where">
              {character ? COPY.photo.friendList : COPY.photo.meList}
            </span>
          </span>
        </span>
        {character && (
          <span className="pf-preview-row" data-end="true">
            <Face name={shown} colors={tint} size={36} radius={12} photo={photo} />
            <span className="pf-preview-bubble">{COPY.photo.chatSide}</span>
          </span>
        )}
        {them && (
          <span className="pf-preview-row">
            <span className="pf-preview-pair" aria-hidden="true">
              <Face
                name={them.name}
                colors={them.colors}
                size={40}
                radius={13}
                photo={them.photo}
              />
              <span className="pf-preview-me" style={{ boxShadow: `0 0 0 2px ${box}` }}>
                <Face name={me.name} colors={me.colors} size={40} radius={13} photo={me.photo} />
              </span>
            </span>
            <span className="pf-preview-text">
              <span className="pf-preview-name">
                {them.name} × {me.name}
              </span>
              <span className="pf-preview-where">{COPY.photo.pairList}</span>
            </span>
          </span>
        )}
      </div>
      <p className="pf-preview-hint">
        {character ? COPY.photo.characterHint : COPY.photo.personaHint}
      </p>
    </div>
  );
}
