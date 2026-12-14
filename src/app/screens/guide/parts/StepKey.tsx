import { updateAiSettings, useAiSettings } from "@app/ai";
import { PROVIDERS, type ProviderId } from "@core/ai";
import { KeyField } from "../../settings";
import { GUIDE_COPY as C } from "../copy";

const IDS: ProviderId[] = ["claude", "gemini"];

/** ① AI 키: 첫 설정 E2와 같은 회사 고르기 + 키 칸 (붙여넣기 → 연결 확인 중 → 연결됐어요) */
export function StepKey() {
  const p = useAiSettings().provider;
  return (
    <>
      <div role="radiogroup" aria-label="AI 회사" className="st-seg st-seg--2 st-glass">
        {IDS.map((id) => (
          // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={id === p}
            onClick={() => updateAiSettings((x) => ({ ...x, provider: id }))}
          >
            {PROVIDERS[id].label}
          </button>
        ))}
      </div>
      <KeyField key={p} provider={p} />
      <p className="st-hint">{C.keyNote}</p>
    </>
  );
}
