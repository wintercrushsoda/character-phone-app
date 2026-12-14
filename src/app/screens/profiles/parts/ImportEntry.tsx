import { useActions } from "@app/state";
import { Icon } from "@app/ui";
import {
  type MergeMode,
  mergeCharacterText,
  mergePairText,
  type TalkDraft,
} from "@core/talkImport";
import type { Character, Pair } from "@core/types";
import { useCallback, useEffect, useState } from "react";
import { COPY } from "../copy";
import { useOpenRequest } from "./importSession";

const T = COPY.importTalk;
/** 바뀐 칸 테두리를 두르는 시간 */
const FLASH_MS = 2400;

/**
 * 페어 편집에서 대화 가져오기 (시안 I1). 넣으면 바로 저장한다:
 * 관계·이야기는 페어에, 성격·말투 제안은 캐릭터 프로필에.
 * 편집 중이던 다른 칸은 그대로 두고, 관계·이야기 칸만 새 글로 맞춘다(setText).
 */
export function useImportTalk(opts: {
  pair: Pair;
  character: Character | undefined;
  now: { relationship: string; memory: string };
  setText: (next: { relationship: string; memory: string }) => void;
}) {
  const actions = useActions();
  const [open, setOpen] = useState(false);
  // 진행 알약·끝남 배너를 누르면 이 창을 다시 연다 (시안 I3·I4)
  const openWindow = useCallback(() => setOpen(true), []);
  useOpenRequest(`pair:${opts.pair.id}`, openWindow);
  const [notice, setNotice] = useState<string | null>(null);
  const [flash, setFlash] = useState({ relationship: false, memory: false });

  useEffect(() => {
    if (!flash.relationship && !flash.memory) return;
    const t = window.setTimeout(() => setFlash({ relationship: false, memory: false }), FLASH_MS);
    return () => window.clearTimeout(t);
  }, [flash]);

  const put = (d: TalkDraft, mode: MergeMode) => {
    const { pair, character } = opts;
    const next = mergePairText(opts.now, d, mode);
    actions.savePair({ ...pair, ...next });
    opts.setText(next);
    const toProfile = !!character && d.personality.length + d.speech.length > 0;
    if (character && toProfile)
      actions.saveCharacter({ ...character, ...mergeCharacterText(character, d) });
    const name = character?.name ?? "";
    setNotice(
      mode === "append" ? T.done(d.memory.length, name, toProfile) : T.replaced(name, toProfile),
    );
    setFlash({ relationship: d.relationship.length > 0, memory: d.memory.length > 0 });
    setOpen(false);
  };

  return { open, setOpen, notice, flash, put };
}

/** "지금까지의 이야기" 밑 입구 줄 + 넣은 뒤 안내 */
export function ImportEntry({ onOpen, notice }: { onOpen: () => void; notice: string | null }) {
  return (
    <>
      <button type="button" className="it-entry glass-widget pf-press" onClick={onOpen}>
        <Icon name="install" size={22} stroke={1.8} />
        <span className="it-entry-text">
          <b>{T.entry}</b>
          <small>{T.entrySub}</small>
        </span>
        <Icon name="chevronRight" size={18} stroke={1.8} color="var(--text-3)" />
      </button>
      {notice && (
        <p className="it-done" role="status">
          {notice}
        </p>
      )}
    </>
  );
}
