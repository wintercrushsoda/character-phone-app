import { returnToGuideAfterPair, updateGuide } from "@app/guide";
import { navigate, pairNewHref, phoneNewHref, useActions } from "@app/state";
import { Icon } from "@app/ui";
import { redoCharacter, tookPair } from "@core/guide";
import type { PairId, PhoneId } from "@core/types";
import { useState } from "react";
import { createPortal } from "react-dom";
import { NO_PHONE_TINT, StartChoice, StartFromTalk, type StartPairFields } from "../../profiles";
import { GUIDE_COPY as C } from "../copy";
import type { GuideView } from "../useGuideView";
import { PairFaces } from "./Pair";

/**
 * ② 첫 캐릭터: "대화 파일로 시작(추천)" / "직접 고르고 쓰기" 카드 두 개 (N1과 같은 부품).
 * 파일로 시작하면 N1·N2 창이 그대로 열리고, 만든 페어는 첫 폰에 담는다.
 * 직접 고르면 새 페어 화면으로 갔다가 만든 뒤 길잡이로 돌아온다.
 * 끝나면 카드 대신 "캐릭터 × 나" 카드와 "다시 하기".
 */
export function StepCharacter({ view: v }: { view: GuideView }) {
  const actions = useActions();
  const [fileOpen, setFileOpen] = useState(false);
  const made = v.done[2]
    ? (v.guide.pair ?? (v.madeBefore ? { how: "before" as const, storyLines: 0 } : null))
    : null;
  const phone = v.data.phones[0] ?? null;

  if (made && v.pair) {
    const pairName = `${v.name} × ${v.data.personas.find((p) => p.id === v.pair?.personaId)?.name ?? "나"}`;
    return (
      <>
        <div className="gd-made st-glass">
          <PairFaces view={v} size={40} />
          <span className="gd-made-text">
            <span className="gd-made-title">{pairName}</span>
            <span className="gd-made-sub">
              {made.how === "file"
                ? C.madeFile(made.storyLines)
                : made.how === "before"
                  ? C.madeBefore
                  : C.madeManual}
            </span>
          </span>
          <span className="gd-made-check" aria-hidden="true">
            <Icon name="check" size={16} stroke={2.6} />
          </span>
        </div>
        <button type="button" className="gd-redo tap" onClick={() => updateGuide(redoCharacter)}>
          {C.redo}
        </button>
      </>
    );
  }

  /** 파일로 만든 페어를 담을 곳: 첫 폰, 폰이 없으면 새 폰 */
  const makePair = (fields: StartPairFields): PairId => {
    const phoneId =
      (phone?.id as PhoneId | undefined) ??
      actions.createPhone({
        name: fields.characterName ? `${fields.characterName}의 폰` : C.newPhone,
        carrier: "",
        colors: NO_PHONE_TINT,
      });
    return actions.createPair(phoneId, fields);
  };

  return (
    <>
      <StartChoice
        colors={phone?.colors}
        onFile={() => setFileOpen(true)}
        onSelf={() => {
          returnToGuideAfterPair();
          navigate(phone ? pairNewHref(phone.id) : phoneNewHref);
        }}
      />
      {/* 길잡이 창(PC는 유리 창) 밖에 그려야 화면 전체를 덮는다 */}
      {fileOpen &&
        createPortal(
          <div className="gd-over">
            <StartFromTalk
              colors={phone?.colors ?? NO_PHONE_TINT}
              makePair={makePair}
              skipDone
              onClose={() => setFileOpen(false)}
              onDone={(r) => {
                setFileOpen(false);
                updateGuide((g) => ({
                  ...g,
                  pair: { pairId: r.pairId, how: "file", storyLines: r.storyLines },
                }));
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
