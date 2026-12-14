import { updateGuide } from "@app/guide";
import { guideHref, navigate } from "@app/state";
import { reopenGuide } from "@core/guide";
import { useGuideView } from "./useGuideView";

/** 알약의 "이어서 하기"·설정의 "길잡이 다시 열기": 닫은 자리 또는 아직 안 한 첫 단계부터 */
export function useReopenGuide(): () => void {
  const v = useGuideView();
  return () => {
    if (!v) return;
    updateGuide((g) => reopenGuide(g, v.done));
    navigate(guideHref);
  };
}
