import { useActions } from "@app/state";
import { Icon } from "@app/ui";
import { colorsOfCharacter } from "@core/profiles";
import type { InitiativeLevel } from "@core/types";
import { Face, NO_PHONE_TINT } from "../../profiles";
import { GUIDE_COPY as C } from "../copy";
import type { GuideView } from "../useGuideView";

const QUIET = { from: 1, to: 8 };

/** ③ 먼저 톡: 얼굴 + 고른 빈도의 예시 말 + 끔·가끔·보통·자주 (기본 보통), 방해 금지 시간, 사용량 안내 */
export function StepTalk({ view: v }: { view: GuideView }) {
  const { savePair } = useActions();
  const pair = v.pair;
  if (!pair) return <p className="gd-empty st-glass">{C.noPair}</p>;
  const level = pair.initiative;
  const pick = (initiative: InitiativeLevel) =>
    savePair({ ...pair, initiative, quietHours: pair.quietHours ?? { ...QUIET } });
  const quiet = pair.quietHours ?? QUIET;
  const tint = colorsOfCharacter(v.data, pair.characterId) ?? NO_PHONE_TINT;
  return (
    <>
      <div className="gd-card st-glass">
        <div className="gd-talk">
          <Face name={v.name} colors={tint} size={40} radius={14} photo={v.character?.photoId} />
          <span className="gd-talk-line" aria-live="polite">
            {C.example[level](v.name)}
          </span>
        </div>
        <div role="radiogroup" aria-label={C.levelLabel} className="st-seg gd-seg4">
          {C.levels.map(([id, label]) => (
            // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={level === id}
              onClick={() => pick(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="gd-row st-glass" data-dim={level === "off"}>
        <span className="st-tile" aria-hidden="true">
          <Icon name="moon" size={18} stroke={1.8} />
        </span>
        <span className="gd-row-label">{C.quiet}</span>
        <span className="gd-row-value">
          {quiet.from === QUIET.from && quiet.to === QUIET.to
            ? C.quietValue
            : `${quiet.from}시 ~ ${quiet.to}시`}
        </span>
      </div>
      <p className="st-hint">{C.talkNote}</p>
    </>
  );
}
