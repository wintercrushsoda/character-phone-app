import { updateAiSettings, useAiKeys, useAiSettings } from "@app/ai";
import { Icon } from "@app/ui";
import { PROVIDERS, type ProviderId } from "@core/ai";
import { COPY, SETUP_COPY } from "./copy";
import { KeyField } from "./KeyField";

const IDS: ProviderId[] = ["claude", "gemini"];

/**
 * 첫 설정 2단계: AI 키 (시안 E2, A-08). ② 내 서버에서 설치 비밀번호(E1) 다음에 온다.
 * 키는 서버에 잠가 저장된다. 모델·생각 깊이는 기본값으로 두고, 나중에 AI 설정(G1)에서 바꾼다.
 * 다음·나중에 할게요는 3단계 화면이 생기기 전까지 폰 관리로 간다 (부르는 쪽이 정한다).
 */
export function SetupAiKey({
  onBack,
  onNext,
  onLater,
}: {
  onBack: () => void;
  onNext: () => void;
  onLater: () => void;
}) {
  const s = useAiSettings();
  const keys = useAiKeys();
  const p = s.provider;
  const ready = keys[p].set;

  return (
    <main className="st">
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="st-inner">
          <header className="st-head st-head--step">
            <button
              type="button"
              className="st-back glass-button tap"
              aria-label={COPY.back}
              onClick={onBack}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
            <span className="st-step">{SETUP_COPY.step}</span>
          </header>
          <h1 className="st-title">{SETUP_COPY.title}</h1>
          <p className="st-lead">{SETUP_COPY.lead}</p>

          <div role="radiogroup" aria-label={COPY.provider} className="st-seg st-seg--2 st-glass">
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
          <p className="st-hint">{SETUP_COPY.later}</p>

          <p className="st-note">
            <Icon name="lock" size={16} stroke={1.8} />
            <span>{SETUP_COPY.note}</span>
          </p>
          <div className="st-actions">
            <button
              type="button"
              className="st-primary tap"
              aria-disabled={!ready}
              onClick={() => ready && onNext()}
            >
              {SETUP_COPY.next}
            </button>
            <button type="button" className="st-later tap" onClick={onLater}>
              {SETUP_COPY.skip}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
