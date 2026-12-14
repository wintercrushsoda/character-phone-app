import { SERVER_MODE, updateAiSettings, useAiKeys, useAiSettings } from "@app/ai";
import { aiSettingsHref, useAccountData, useNow } from "@app/state";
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
import { localOffsetMin, tokenLabel, usageReport, usdLabel, wonLabel } from "@core/usage";
import { useState } from "react";
import { centeredPhone, openPhoneSettings } from "../phones";
import { PushSettingsRow } from "../push";
import { COPY } from "./copy";
import { KeyField } from "./KeyField";
import { ManageSettings } from "./ManageSettings";
import { UsageSettings } from "./UsageSettings";

const IDS: ProviderId[] = ["claude", "gemini"];

/** 지금 고른 회사의 칸 하나만 바꾼다 */
const per = <K extends "keys" | "model" | "custom">(
  s: Settings,
  field: K,
  p: ProviderId,
  value: Settings[K][ProviderId],
): Settings => ({ ...s, [field]: { ...s[field], [p]: value } });

/**
 * 앱 설정 (시안 S3·G1, A-01~A-03·A-05). 폰 밖 = 모든 폰에 같은 것.
 * 범위 알약 → 폰 설정 가는 길 카드 → AI(사용량·한도, 회사·키·모델·생각 깊이) → 알림 → 앱 밝기 → 관리.
 * 회사 고르기 → 키 붙여넣기(바로 연결 확인) → 모델 → 생각 깊이. 회사마다 키·모델을 따로 기억한다.
 * 폰 관리 메뉴에서 열거나, 대화방 오류 안내에서 위에 겹쳐 연다.
 * AI 묶음 맨 위 "AI 사용량 · 한도" 줄을 누르면 사용량 화면(시안 C1)으로. start가 있으면 그 화면을 바로 연다.
 */
export function AiSettings({
  onBack,
  start,
}: {
  onBack: () => void;
  start?: "usage" | "firstTalk";
}) {
  const [usage, setUsage] = useState(start !== undefined);
  if (usage)
    return (
      <UsageSettings
        onBack={start ? onBack : () => setUsage(false)}
        start={start === "firstTalk" ? "firstTalk" : "usage"}
      />
    );
  return <AiSettingsMain onBack={onBack} onUsage={() => setUsage(true)} />;
}

function AiSettingsMain({ onBack, onUsage }: { onBack: () => void; onUsage: () => void }) {
  const s = useAiSettings();
  const keys = useAiKeys();
  const p = s.provider;
  const _info = PROVIDERS[p];
  const models = modelsOf(s, p);
  const picked = pickedModel(s, p);
  const base = defaultModelOf(s, p);
  const theme = useThemeMode();
  const data = useAccountData();
  const phone = data ? centeredPhone(data.phones) : undefined;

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
          {/* 폰 밖 = 모든 폰에 같은 것 (시안 S3) */}
          <span className="st-scope">{COPY.scope}</span>
          {phone && (
            <button
              type="button"
              className="st-way st-glass"
              onClick={() => openPhoneSettings(phone.id, { from: aiSettingsHref })}
            >
              <span className="st-tile st-way-tile" aria-hidden="true">
                <Icon name="device" size={18} stroke={1.8} />
              </span>
              <span className="st-way-text">
                <span className="st-way-title">{COPY.way.title}</span>
                <span className="st-way-body">{COPY.way.body}</span>
                <span className="st-way-go">{COPY.way.go(phone.name)}</span>
              </span>
            </button>
          )}

          <span className="st-label">{COPY.ai}</span>
          {/* AI 사용량 · 한도 (시안 C1): 비용은 여기에서만 본다. 먼저 톡 하루 한도도 그 안에 */}
          <UsageRow provider={p} onOpen={onUsage} />
          <p className="st-foot">{COPY.usage.rowFoot}</p>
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

          {/* 알림 (I-06, 시안 F1 장면 4) */}
          <PushSettingsRow />

          {/* 앱 밝기 (T7, 시안 S3): 폰 밖 화면만. 폰 안 색은 폰 설정의 폰 테마. 이 기기에만 저장 */}
          <span className="st-label">{COPY.screen}</span>
          <div role="radiogroup" aria-label={COPY.themeLabel} className="st-seg st-seg--3 st-glass">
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
          <p className="st-foot">{COPY.themeNote}</p>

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

/** 설정 › AI 묶음의 "AI 사용량 · 한도" 줄. 부제는 이번 달 합계 */
function UsageRow({ provider, onOpen }: { provider: ProviderId; onOpen: () => void }) {
  const data = useAccountData();
  const now = useNow();
  const month = usageReport(data?.usage ?? [], now, localOffsetMin(now)).month;
  const sub =
    provider === "gemini"
      ? COPY.usage.rowSubTokens(tokenLabel(month.inputTokens + month.outputTokens))
      : COPY.usage.rowSub(usdLabel(month.dollars), wonLabel(month.dollars));
  return (
    <div className="st-manage st-glass">
      <button type="button" className="st-manage-row us-row" onClick={onOpen}>
        <span className="st-tile" aria-hidden="true">
          <Icon name="chart" size={18} stroke={1.8} />
        </span>
        <span className="us-row-text">
          <span>{COPY.usage.row}</span>
          <span className="us-row-sub">{sub}</span>
        </span>
        <Icon name="chevronRight" size={14} stroke={2.4} />
      </button>
    </div>
  );
}
