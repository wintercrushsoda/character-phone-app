import { Icon } from "@app/ui";
import { GUIDE_COPY as C } from "./copy";
import { useReopenGuide } from "./useReopenGuide";

/** 설정 관리 묶음 맨 위 "길잡이 다시 열기" 줄 (관리 묶음의 줄 모양 그대로) */
export function ReopenGuideRow() {
  const reopen = useReopenGuide();
  return (
    <button type="button" className="st-manage-row" onClick={reopen}>
      <span className="st-tile" aria-hidden="true">
        <Icon name="sparkle" size={18} stroke={1.8} />
      </span>
      <span className="st-row-label">{C.reopen}</span>
      <span className="st-manage-value">
        <Icon name="chevronRight" size={14} stroke={2.4} />
      </span>
    </button>
  );
}
