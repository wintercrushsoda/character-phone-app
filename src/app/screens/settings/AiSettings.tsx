import { SERVER_MODE, updateAiSettings, useAiKeys, useAiSettings } from "@app/ai";
import { setThemeMode, useThemeMode } from "@app/theme";
import { Icon } from "@app/ui";
import {
  CUSTOM_MODEL,
  defaultModelOf,
  modelsOf,
  PROVIDERS,
  type ProviderId,
  pickedModel,
  type AiSettings as Settings,
} from "@core/ai";
import { PushSettingsRow } from "../push";
import { COPY } from "./copy";
import { KeyField } from "./KeyField";
import { LimitSettings } from "./LimitSettings";
import { ManageSettings } from "./ManageSettings";

const IDS: ProviderId[] = ["claude", "gemini"];

/** 지금 고른 회사의 칸 하나만 바꾼다 */
const per = <K extends "keys" | "model" | "custom">(
  s: Settings,
  field: K,
  p: ProviderId,
  value: Settings[K][ProviderId],
): Settings => ({ ...s, [field]: { ...s[field], [p]: value } });

/**
 * 설정 (시안 G1, A-01~A-03·A-05). 맨 위 "화면" 묶음에 테마 고르기(T7), 그 밑 "AI" 묶음.
 * 회사 고르기 → 키 붙여넣기(바로 연결 확인) → 모델 → 생각 깊이. 회사마다 키·모델을 따로 기억한다.
 * 폰 관리 메뉴에서 열거나, 대화방 오류 안내에서 위에 겹쳐 연다.
 */
export function AiSettings({ onBack }: { onBack: () => void }) {
  const s = useAiSettings();
  const keys = useAiKeys();
  const p = s.provider;
  const _info = PROVIDERS[p];
  const models = modelsOf(s, p);
  const picked = pickedModel(s, p);
  const base = defaultModelOf(s, p);
  const theme = useThemeMode();

  return (
    <main className="st" data-big>
      <div className="st-bg" aria-hidden="true">
        <span className="st-blob st-blob--1" />
        <span className="st-blob st-blob--2" />
      </div>
      <div className="st-veil" aria-hidden="true" />
      <div className="st-scroll">
        <div className="st-inner">
          <header className="st-head">
            <button
              type="button"
              className="st-back glass-button tap"
              aria-label={COPY.back}
              onClick={onBack}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
          </header>
          <h1 className="st-title">{COPY.title}</h1>

          {/* 알림 (I-06, 시안 F1 장면 4) */}
          <PushSettingsRow />

          {/* 먼저 톡 하루 한도 (I-07, 시안 F1·F2) */}
          <LimitSettings />

          {/* 화면 테마 (T7): 자동 · 밝게 · 어둡게. 이 기기에만 저장 */}
          <span className="st-label">{COPY.screen}</span>
          <div className="st-theme st-glass">
            <div className="st-theme-head">
              <span className="st-tile" aria-hidden="true">
                <Icon name="sun" size={18} stroke={1.8} />
              </span>
              <span>{COPY.theme}</span>
            </div>
            <div role="radiogroup" aria-label={COPY.themeLabel} className="st-tseg">
              {COPY.themes.map(([id, label]) => (
                // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={theme === id}
                  onClick={() => setThemeMode(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="st-foot">{COPY.themeNote}</p>

          <span className="st-label st-label--section">{COPY.ai}</span>
          <p className="st-lead">{COPY.lead}</p>

          {/* 회사 고르기 (A-01): 연결된 회사에는 초록 점 */}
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
                <span className="st-dot" data-on={keys[id].set} aria-hidden="true" />
              </button>
            ))}
          </div>

          {/* 키 (A-05: 붙여넣으면 바로 연결 확인) */}
          <KeyField key={p} provider={p} />

          {/* 모델 (A-02): 목록 + 직접 입력 */}
          <span className="st-label">{COPY.model}</span>
          <div role="radiogroup" aria-label={COPY.model} className="st-list st-glass">
            {models.length === 0 && <p className="st-empty">{COPY.noList}</p>}
            {[...models, { id: CUSTOM_MODEL, label: COPY.custom }].map((m) => (
              // biome-ignore lint/a11y/useSemanticElements: 줄 전체를 누르는 고르기라 버튼에 radio 역할을 준다
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={picked === m.id}
                className="st-option"
                onClick={() => updateAiSettings((x) => per(x, "model", p, m.id))}
              >
                <span className="st-ring" aria-hidden="true" />
                <span className="st-option-label">{m.label}</span>
                {m.id === base && <span className="st-badge">{COPY.isDefault}</span>}
              </button>
            ))}
            {picked === CUSTOM_MODEL && (
              <div className="st-custom">
                <input
                  aria-label={COPY.customName}
                  placeholder={COPY.customHint}
                  autoComplete="off"
                  spellCheck={false}
                  value={s.custom[p]}
                  onChange={(e) => {
                    const v = e.target.value;
                    updateAiSettings((x) => per(x, "custom", p, v));
                  }}
                />
              </div>
            )}
          </div>

          {/* 생각 깊이 (A-03) */}
          <span className="st-label">{COPY.depth}</span>
          <div role="radiogroup" aria-label={COPY.depth} className="st-seg st-seg--3 st-glass">
            {COPY.depths.map(([id, label]) => (
              // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={s.depth === id}
                onClick={() => updateAiSettings((x) => ({ ...x, depth: id }))}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="st-hint">{COPY.depthHint[s.depth]}</p>

          {/* 관리: 새 버전 확인(D-08) · 진단 정보 복사(D-07) · 기본값으로 되돌리기(D-09) */}
          <ManageSettings />

          <p className="st-note">
            <Icon name="lock" size={16} stroke={1.8} />
            <span>{SERVER_MODE ? COPY.noteServer : COPY.note}</span>
          </p>
        </div>
      </div>
    </main>
  );
}
