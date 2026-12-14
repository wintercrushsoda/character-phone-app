import { useAccountData, useSpendPreview } from "@app/state";
import { Icon } from "@app/ui";
import { costLabel } from "@core/talkImport";
import { tokenLabel, usdLabel } from "@core/usage";
import { COPY } from "../copy";

const T = COPY.importTalk;

/**
 * 확인 단계의 비용 카드 (시안 I3·I4). 달러보다 "지금보다 얼마나 느는지"를 크게 보여 준다.
 * - 한도가 켜져 있으면 "이번 달 한도 32% → 41%" + 한도 막대(C1 막대 모양, 늘어날 만큼 빗금)
 * - 꺼져 있으면 "이번 달 사용량 +18%"
 * - 처음 써서 비교할 게 없으면 예상 금액을 크게
 * 달러·원·묶음 수는 밑에 작게. 한도를 넘으면 경고색과 경고 상자.
 */
export function ImportSpend({ dollars, parts }: { dollars: number | null; parts: number }) {
  const data = useAccountData();
  const preview = useSpendPreview({ dollars: dollars ?? 0 });
  const limit = data?.spendLimit?.on ? data.spendLimit : null;
  const per = limit?.period ?? "month";
  const money = dollars == null ? null : costLabel(dollars);
  const small = money ? T.costSmall(money.dollars, money.won, parts) : T.costUnknown;
  const pct = preview.limitPct;
  const over = preview.overAfter && !!pct;

  if (dollars == null || (!pct && preview.growthPct == null)) {
    return (
      <>
        <p className="it-label">{T.costTitle}</p>
        <div className="it-cost glass-widget">
          <Icon name="coin" size={22} stroke={1.7} />
          <div>
            <p className="it-cost-num num">{money ? money.dollars : T.costUnknown}</p>
            {money && <p className="it-cost-sub">{small}</p>}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <p className="it-label">{T.costTitle}</p>
      <div className="it-spend glass-widget" data-over={over || undefined}>
        <div className="it-spend-head">
          <span>{pct ? T.limitTitle(per) : T.usageTitle(per)}</span>
          <b className="num">{pct ? `${pct.before}% → ${pct.after}%` : `+${preview.growthPct}%`}</b>
        </div>
        {pct && limit && (
          <>
            <div className="it-spend-bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, pct.before)}%` }} />
              <span
                className="it-spend-add"
                style={{
                  left: `${Math.min(100, pct.before)}%`,
                  width: `${Math.max(0, Math.min(100, pct.after) - Math.min(100, pct.before))}%`,
                }}
              />
            </div>
            <div className="it-spend-foot">
              <span>{T.nowPct(pct.before)}</span>
              <span>
                {T.limitCap(
                  limit.unit === "tokens" ? tokenLabel(limit.tokens) : usdLabel(limit.dollars),
                )}
              </span>
            </div>
          </>
        )}
        <p className="it-spend-small">{small}</p>
      </div>
      {over && limit && (
        <p className="it-spend-warn" role="note">
          {limit.atLimit === "stop" ? T.overStop : T.overWarn}
        </p>
      )}
    </>
  );
}
