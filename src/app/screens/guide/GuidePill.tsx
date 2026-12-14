import { updateGuide, useGuide } from "@app/guide";
import { Icon } from "@app/ui";
import { pillStep } from "@core/guide";
import { GUIDE_COPY as C } from "./copy";
import { useReopenGuide } from "./useReopenGuide";

/**
 * 길잡이를 "나중에"로 닫았을 때 폰 관리 화면에 뜨는 알약 (시안 W1·W2 "닫았을 때").
 * 백업 알림과 같은 자리·모양(모바일은 독 위, PC는 오른쪽 위)이라 bk-nudge 모양을 그대로 쓴다.
 * ×로 닫으면 설정의 "길잡이 다시 열기"로만 연다.
 */
export function GuidePill({ hidden }: { hidden?: boolean }) {
  const guide = useGuide();
  const reopen = useReopenGuide();
  const n = pillStep(guide);
  if (n === null || hidden) return null;
  return (
    <div className="bk-nudge gd-pill" role="status">
      <span className="bk-nudge-icon" aria-hidden="true">
        <Icon name="sparkle" size={16} stroke={2} />
      </span>
      <span className="bk-nudge-text">{C.pill(n)}</span>
      <button type="button" className="bk-nudge-go tap" onClick={reopen}>
        {C.pillGo}
      </button>
      <button
        type="button"
        className="gd-pill-x tap"
        aria-label={C.pillClose}
        onClick={() => updateGuide((g) => ({ ...g, status: "dismissed" }))}
      >
        <Icon name="clear" size={16} stroke={2} />
      </button>
    </div>
  );
}

/** 폰 관리 알약이 보이는지 (백업 알림은 그동안 숨긴다) */
export function useGuidePillShown(): boolean {
  return pillStep(useGuide()) !== null;
}
