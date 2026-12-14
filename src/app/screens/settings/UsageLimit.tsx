import { useLimitChoice } from "@app/ai";
import { useAccountData, useActions } from "@app/state";
import { Icon } from "@app/ui";
import type { SpendLimit } from "@core/types";
import { tokenLabel, usdLabel } from "@core/usage";
import { COPY } from "./copy";

const T = COPY.usage;

/** 금액 칸 (시안 C1: 한 달 $1–30, 하루 $0.1–2). 토큰은 1달러 = 40만 토큰으로 어림한 칸 */
const USD = { month: [1, 2, 3, 5, 10, 20, 30], day: [0.1, 0.2, 0.3, 0.5, 1, 2] } as const;
const TOKENS_PER_USD = 400_000;
const START = { month: 5, day: 0.5 } as const;

type Choice = Omit<SpendLimit, "updatedAt">;

/** 처음 켤 때: 한 달 $5, 알림만 */
const fresh = (tokens: boolean): Choice => ({
  on: true,
  period: "month",
  unit: tokens ? "tokens" : "usd",
  dollars: START.month,
  tokens: START.month * TOKENS_PER_USD,
  atLimit: "warn",
});

/**
 * 한도 묶음 (시안 C1 4번). 비용 한도 스위치 · 기준(하루/한 달) · 금액 −/+ · 닿으면(알림만/멈추기),
 * 마지막 줄은 먼저 톡 하루 한도로 가는 줄. 계정에 저장해서 다른 기기와 서버 먼저 톡도 같은 한도를 지킨다.
 */
export function UsageLimit({ tokens, onFirstTalk }: { tokens: boolean; onFirstTalk: () => void }) {
  const data = useAccountData();
  const actions = useActions();
  const ft = useLimitChoice();
  const saved = data?.spendLimit ?? null;
  const c: Choice = saved
    ? { ...saved, unit: tokens ? "tokens" : "usd" }
    : { ...fresh(tokens), on: false };
  const set = (patch: Partial<Choice>) => actions.setSpendLimit({ ...c, ...patch });
  const steps = USD[c.period];
  const asUsd = c.unit === "tokens" ? c.tokens / TOKENS_PER_USD : c.dollars;
  const step = (d: 1 | -1) => {
    let i = steps.findIndex((v) => v >= asUsd - 1e-9);
    if (i < 0) i = steps.length - 1;
    const next = steps[Math.max(0, Math.min(steps.length - 1, i + d))] ?? asUsd;
    set({ dollars: next, tokens: next * TOKENS_PER_USD });
  };
  const shown = c.unit === "tokens" ? tokenLabel(c.tokens).replace(" 토큰", "") : usdLabel(asUsd);

  return (
    <div className="us-limit st-glass">
      <button
        type="button"
        className="st-row st-switch-row"
        role="switch"
        aria-checked={c.on}
        onClick={() => set({ on: !c.on })}
      >
        <span className="st-tile" aria-hidden="true">
          <Icon name="gauge" size={18} stroke={1.8} />
        </span>
        <span className="st-row-label">{T.limitOn}</span>
        <span className="st-switch" data-on={c.on} aria-hidden="true" />
      </button>
      <div className="us-limit-body" data-off={!c.on} inert={!c.on || undefined}>
        <div className="us-limit-row">
          <span>{T.basis}</span>
          <Seg
            label={T.basis}
            items={T.bases}
            value={c.period}
            onPick={(period) =>
              set({
                period,
                dollars: START[period],
                tokens: START[period] * TOKENS_PER_USD,
              })
            }
          />
        </div>
        <div className="us-limit-row">
          <span>{c.unit === "tokens" ? T.amountTokens : T.amount}</span>
          <span className="st-step">
            <button type="button" aria-label={T.less} onClick={() => step(-1)}>
              −
            </button>
            <span className="num" aria-live="polite">
              {shown}
            </span>
            <button type="button" aria-label={T.more} onClick={() => step(1)}>
              +
            </button>
          </span>
        </div>
        <div className="us-limit-row">
          <span>{T.atLimit}</span>
          <Seg
            label={T.atLimit}
            items={T.acts}
            value={c.atLimit}
            onPick={(atLimit) => set({ atLimit })}
          />
        </div>
        <p className="us-limit-hint" data-stop={c.atLimit === "stop"}>
          {T.actHint[c.atLimit]}
        </p>
      </div>
      <button type="button" className="st-manage-row us-ft-row" onClick={onFirstTalk}>
        <span className="st-tile" aria-hidden="true">
          <Icon name="bell" size={18} stroke={1.8} />
        </span>
        <span className="st-row-label">{T.firstTalk}</span>
        <span className="st-manage-value num">
          {T.firstTalkValue(ft.on, ft.perPair, ft.total)}
          <Icon name="chevronRight" size={14} stroke={2.4} />
        </span>
      </button>
    </div>
  );
}

function Seg<K extends string>({
  label,
  items,
  value,
  onPick,
}: {
  label: string;
  items: readonly (readonly [K, string])[];
  value: K;
  onPick: (k: K) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="st-tseg us-seg2">
      {items.map(([id, text]) => (
        // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
