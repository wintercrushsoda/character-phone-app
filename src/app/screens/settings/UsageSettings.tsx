import { useAiSettings } from "@app/ai";
import { useAccountData, useNow, useSpend } from "@app/state";
import { Icon } from "@app/ui";
import type { AccountData, PairId } from "@core/types";
import {
  localOffsetMin,
  tokenLabel,
  type UsageTotal,
  usageReport,
  usdLabel,
  wonLabel,
} from "@core/usage";
import { useState } from "react";
import { COPY } from "./copy";
import { LimitSettings } from "./LimitSettings";
import { UsageLimit } from "./UsageLimit";

const T = COPY.usage;

/** 금액(가격을 알면) 또는 토큰 수 */
const amount = (t: UsageTotal, tokens: boolean) =>
  tokens ? tokenLabel(t.inputTokens + t.outputTokens) : usdLabel(t.dollars);

/**
 * AI 사용량 · 한도 (시안 C1·C2). 설정 › AI 묶음의 줄에서 연다. 대화 화면에는 비용을 보여 주지 않는다.
 * 위에서부터 요약 카드 · 어디에 썼나 · 페어별 · 한도 묶음(먼저 톡 하루 한도 줄 포함) · 안내 한 줄.
 */
export function UsageSettings({
  onBack,
  start = "usage",
}: {
  onBack: () => void;
  start?: "usage" | "firstTalk";
}) {
  const [view, setView] = useState<"usage" | "firstTalk">(start);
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
              onClick={view === "usage" || start === "firstTalk" ? onBack : () => setView("usage")}
            >
              <Icon name="chevronLeft" size={20} stroke={1.8} />
            </button>
          </header>
          {view === "usage" ? (
            <Usage onFirstTalk={() => setView("firstTalk")} />
          ) : (
            <>
              <h1 className="st-title">{T.firstTalk}</h1>
              <LimitSettings />
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function Usage({ onFirstTalk }: { onFirstTalk: () => void }) {
  const data = useAccountData();
  const now = useNow();
  const spend = useSpend();
  const tokens = useAiSettings().provider === "gemini";
  const [per, setPer] = useState<"day" | "month">("month");
  const r = usageReport(data?.usage ?? [], now, localOffsetMin(now));
  const shown = per === "month" ? r.month : r.today;
  const pct = Math.round(spend.ratio * 100);
  const level = spend.level === "over" ? "over" : spend.level === "near" ? "near" : "ok";
  const reply = r.byKind.find((k) => k.kind === "reply")?.total;
  const kindSum = (keep: (k: string) => boolean) =>
    r.byKind.filter((k) => keep(k.kind)).reduce((n, k) => n + measure(k.total, tokens), 0);
  const kinds = [
    { id: "reply", label: T.kinds.reply, v: kindSum((k) => k === "reply" || k === "memo") },
    { id: "firstTalk", label: T.kinds.firstTalk, v: kindSum((k) => k === "firstTalk") },
    { id: "other", label: T.kinds.other, v: kindSum((k) => k === "recap" || k === "import") },
  ];
  const kindAll = kinds.reduce((n, k) => n + k.v, 0);
  const fmt = (v: number) => (tokens ? tokenLabel(v) : usdLabel(v));

  return (
    <>
      <h1 className="st-title">{T.title}</h1>

      {/* 요약 카드: 오늘/이번 달 · 큰 숫자 · 한도 막대 · 답장 1번 평균 */}
      <div className="us-card st-glass">
        <div role="radiogroup" aria-label={T.period} className="st-tseg us-seg">
          {T.periods.map(([id, label]) => (
            // biome-ignore lint/a11y/useSemanticElements: 알약 모양 고르기는 input radio로 그리기 어려워 버튼에 radio 역할을 준다
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={per === id}
              onClick={() => setPer(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="us-big num">{amount(shown, tokens)}</p>
        <p className="us-big-sub">{tokens ? T.tokensOnly : T.paid(wonLabel(shown.dollars))}</p>
        {spend.level !== "off" && (
          <>
            <div className="us-bar" aria-hidden="true">
              <span data-level={level} style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <p className="us-bar-text" data-level={level}>
              {T.ofLimit(
                T.when[spend.period],
                spend.unit === "tokens" ? tokenLabel(spend.limit) : usdLabel(spend.limit),
                pct,
              )}
            </p>
          </>
        )}
        <div className="us-line">
          <span>{T.perTurn}</span>
          <span className="num">{perTurn(reply, tokens)}</span>
        </div>
      </div>

      {/* 어디에 썼나 (이번 달) */}
      <span className="st-label">{T.where}</span>
      <div className="us-card st-glass">
        <div className="us-split" aria-hidden="true">
          {kinds.map((k) => (
            <span
              key={k.id}
              data-kind={k.id}
              style={{ flexGrow: kindAll ? k.v / kindAll : 1 / kinds.length }}
            />
          ))}
        </div>
        <ul className="us-kinds">
          {kinds.map((k) => (
            <li key={k.id}>
              <span className="us-key" data-kind={k.id} aria-hidden="true" />
              <span className="us-kind">{k.label}</span>
              <span className="num">{fmt(k.v)}</span>
            </li>
          ))}
        </ul>
        <p className="us-model">{r.models.length ? T.model(r.models.join(", ")) : T.noModel}</p>
      </div>

      {/* 페어별 (이번 달) */}
      <span className="st-label">{T.byPair}</span>
      <div className="us-pairs st-glass">
        {r.byPair.length === 0 && <p className="st-empty">{T.emptyPairs}</p>}
        {r.byPair.map((p) => (
          <div key={p.pairId ?? "none"} className="us-pair">
            <PairFace data={data} pairId={p.pairId} />
            <span className="us-pair-text">
              <span>{pairName(data, p.pairId)}</span>
              <span>{T.turns(p.total.turns)}</span>
            </span>
            <span className="us-pair-v num">{amount(p.total, tokens)}</span>
          </div>
        ))}
      </div>

      {/* 한도 묶음: 비용 한도 + 먼저 톡 하루 한도 줄 */}
      <span className="st-label">{T.limit}</span>
      <UsageLimit tokens={tokens} onFirstTalk={onFirstTalk} />
      <p className="st-foot">{tokens ? T.footTokens : T.foot}</p>
    </>
  );
}

/** 한도·비율 계산에 쓰는 값: 금액 또는 토큰 수 */
function measure(t: UsageTotal, tokens: boolean) {
  return tokens ? t.inputTokens + t.outputTokens : t.dollars;
}

function perTurn(t: UsageTotal | undefined, tokens: boolean): string {
  if (!t || t.calls === 0) return T.perTurnNone;
  if (tokens) return `약 ${tokenLabel((t.inputTokens + t.outputTokens) / t.calls)}`;
  const one = t.dollars / t.calls;
  return `${usdLabel(one)} · ${wonLabel(one)}`;
}

function pairName(data: AccountData | null, pairId: PairId | null): string {
  if (!pairId) return T.noPair;
  const pair = data?.pairs.find((p) => p.id === pairId);
  const c = data?.characters.find((x) => x.id === pair?.characterId)?.name.trim() || "?";
  const me = data?.personas.find((x) => x.id === pair?.personaId)?.name.trim() || "나";
  return T.pairName(c, me);
}

/** 캐릭터 이름 첫 글자 칸 */
function PairFace({ data, pairId }: { data: AccountData | null; pairId: PairId | null }) {
  const pair = pairId ? data?.pairs.find((p) => p.id === pairId) : undefined;
  const name = data?.characters.find((x) => x.id === pair?.characterId)?.name.trim() ?? "";
  return (
    <span className="us-face" aria-hidden="true">
      {name ? name.slice(0, 1) : <Icon name="file" size={16} stroke={1.8} />}
    </span>
  );
}
