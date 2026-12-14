import { actsOn, plainActs } from "@core/acts";
import {
  AiError,
  ANTHROPIC_BASE,
  type ChatPrompt,
  claudeBody,
  type Depth,
  GEMINI_BASE,
  geminiBody,
  kindFromStatus,
  PROVIDERS,
  type ProviderId,
  readClaudeMessage,
  readGeminiChunk,
} from "@core/ai";
import { limitsOf } from "@core/budget";
import { addMessage, splitReply } from "@core/chat";
import {
  cueFor,
  duePlans,
  type FirstTalkSettings,
  nextWakeAt,
  planInitiative,
} from "@core/initiative";
import { buildInitiativePrompt } from "@core/prompts";
import {
  diffScope,
  fromRecords,
  keyOf,
  type RecordChange,
  type RecordMap,
  recordsFor,
  scopeOf,
  toRecords,
} from "@core/sync";
import type { MessageId, PairId, Timestamp, TokenCounts } from "@core/types";
import { addUsage, readClaudeUsage, readGeminiUsage, spendState } from "@core/usage";
import type { PushMessage } from "@worker/push";

/** 한 번 깨어날 때 보내는 먼저 톡 최대 개수 (나머지는 바로 다음 알람에) */
const MAX_PER_WAKE = 3;
/** AI 오류로 못 보냈으면 이만큼 쉬었다가 다시 해 본다 */
const RETRY_MS = 30 * 60_000;

/** 먼저 톡을 만들 때 저장소·AI와 이어 주는 것 (테스트에서 바꿔 끼운다) */
export interface FirstTalkDeps {
  settings: FirstTalkSettings | null;
  /** 지금 동기화 기록 전부 */
  records(): RecordMap;
  /** 새 메시지 기록을 넣고 연결된 기기에 알린다 */
  put(changes: RecordChange[]): void;
  openKey(p: ProviderId): Promise<string | null>;
  /** AI에 묻는다. onUsage로 실제 사용량(답한 모델, 토큰)을 알려 준다 */
  ask(
    p: ProviderId,
    key: string,
    model: string,
    depth: Depth,
    prompt: ChatPrompt,
    onUsage?: (model: string, tokens: TokenCounts) => void,
  ): Promise<string>;
  now(): Timestamp;
  newId(): string;
  /** 연결된 기기에 푸시 알림 (I-06). 실패해도 먼저 톡은 그대로 둔다 */
  notify?(msg: PushMessage): Promise<void>;
}

/**
 * 먼저 톡은 짧은 한두 마디라 깊이 생각할 일이 아니다. 생각한 양도 답 값(가장 비싼 칸)으로 내므로
 * 고른 생각 깊이와 상관없이 가장 짧게(끔 = low) 한다.
 */
const FIRST_TALK_DEPTH: Depth = "off";

/**
 * ② 내 서버의 먼저 톡 (I-05). 알람이 울리면 때가 된 페어마다 AI로 먼저 톡을 만들어
 * 대화방에 안 읽은 메시지로 넣는다. 다음에 깨어날 시각을 돌려준다 (없으면 null).
 * 설정이나 키가 없으면 아무것도 하지 않는다 (화면이 설정을 보내면 다시 계산한다).
 * 비용 한도를 "멈추기"로 정했고 다 썼으면 보내지 않고 쉬었다가 다시 본다.
 * 실제 사용량은 사용량 기록(usage:*)에 더한다.
 */
export async function runFirstTalk(d: FirstTalkDeps): Promise<Timestamp | null> {
  const s = d.settings;
  if (!s) return null;
  const key = await d.openKey(s.provider);
  if (!key) return null;
  const now = d.now();
  const start = fromRecords(d.records());
  if (spendState(start.usage ?? [], start.spendLimit, now, s.offsetMin).blocks) {
    const wake = nextWakeAt(start, s.offsetMin, now, limitsOf(s.limits));
    return wake === null ? null : Math.max(wake, now + RETRY_MS);
  }
  let failed = false;
  const due = duePlans(fromRecords(d.records()), s.offsetMin, now, limitsOf(s.limits));
  for (const plan of due.slice(0, MAX_PER_WAKE)) {
    try {
      const data = fromRecords(d.records());
      const cue = cueFor(data, plan, now);
      const prompt = buildInitiativePrompt(data, plan.pairId, plan.roomId, now, cue);
      const record = (model: string, tokens: TokenCounts) =>
        d.put([usageChange(d, plan.pairId, s.provider, model, tokens, s.offsetMin)]);
      const parts = splitReply(
        await d.ask(s.provider, key, s.model, FIRST_TALK_DEPTH, prompt, record),
      );
      if (parts.length === 0) throw new AiError("refused");
      // 받는 동안 내가 말을 했으면 버린다
      const fresh = fromRecords(d.records());
      const again = planInitiative(fresh, plan.pairId, s.offsetMin);
      if (!again || again.afterId !== plan.afterId) continue;
      const at = d.now();
      let next = fresh;
      for (const [i, text] of parts.entries()) {
        next = addMessage(next, {
          id: d.newId() as MessageId,
          roomId: plan.roomId,
          sender: "character",
          text,
          photoIds: [],
          sentAt: at + i,
          unread: true,
          deleted: false,
          ...(i === 0 ? { initiative: true } : {}),
        });
      }
      d.put(
        diffScope(
          toRecords(fresh),
          scopeOf.pairChat(plan.pairId),
          recordsFor.pairChat(plan.pairId, next.rooms, next.messages),
        ),
      );
      await d.notify?.(pushFor(fresh, plan.pairId, plan.roomId, parts)).catch(() => {});
    } catch {
      failed = true;
    }
  }
  const wake = nextWakeAt(fromRecords(d.records()), s.offsetMin, d.now(), limitsOf(s.limits));
  // 못 보낸 페어가 아직 "지금"이면 바로 다시 깨지 않고 쉬었다가
  if (failed && wake !== null && wake <= d.now()) return d.now() + RETRY_MS;
  return wake;
}

/** 먼저 톡 한 번의 사용량을 그날 그 페어 묶음에 더한 기록 */
function usageChange(
  d: FirstTalkDeps,
  pairId: PairId,
  provider: ProviderId,
  model: string,
  tokens: TokenCounts,
  offsetMin: number,
): RecordChange {
  const days = fromRecords(d.records()).usage ?? [];
  const day = addUsage(days, {
    at: d.now(),
    offsetMin,
    pairId,
    kind: "firstTalk",
    provider,
    model,
    tokens,
  });
  return { key: keyOf.usage(day), value: day };
}

/**
 * 먼저 톡 알림 내용: 제목은 캐릭터 이름, 본문은 첫 말풍선(별표 몸짓은 글로 풀어서).
 * 누르면 그 페어가 든 폰의 대화방이 열린다 (`?chat=<페어>`).
 */
export function pushFor(
  data: ReturnType<typeof fromRecords>,
  pairId: string,
  roomId: string,
  parts: readonly string[],
): PushMessage {
  const pair = data.pairs.find((p) => p.id === pairId);
  const name = data.characters.find((c) => c.id === pair?.characterId)?.name.trim() || "캐릭터";
  const phone = data.phones.find((p) => p.pairIds.some((id) => id === pairId));
  const more = parts.length > 1 ? ` (+${parts.length - 1})` : "";
  return {
    title: name,
    body: `${plainActs(parts[0] ?? "", actsOn(pair))}${more}`,
    tag: `room:${roomId}`,
    url: phone ? `/p/${phone.id}/?chat=${pairId}` : "/",
  };
}

const KNOWN_CLAUDE = new Set(PROVIDERS.claude.models.map((m) => m.id));

/** 서버에서 AI에 한 번에 묻는다 (스트리밍 아님). 실패하면 AiError */
export async function askAi(
  p: ProviderId,
  key: string,
  model: string,
  depth: Depth,
  prompt: ChatPrompt,
  onUsage?: (model: string, tokens: TokenCounts) => void,
): Promise<string> {
  let res: Response;
  try {
    res =
      p === "claude"
        ? await fetch(`${ANTHROPIC_BASE}/v1/messages`, {
            method: "POST",
            headers: {
              "x-api-key": key,
              "anthropic-version": "2023-06-01",
              "content-type": "application/json",
            },
            body: JSON.stringify(claudeBody(prompt, model, depth, KNOWN_CLAUDE.has(model))),
          })
        : await fetch(`${GEMINI_BASE}/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "x-goog-api-key": key, "content-type": "application/json" },
            body: JSON.stringify(geminiBody(prompt, depth)),
          });
  } catch {
    throw new AiError("offline");
  }
  if (!res.ok) throw new AiError(kindFromStatus(res.status));
  const body: unknown = await res.json();
  const b = (body ?? {}) as { usage?: unknown; usageMetadata?: unknown; model?: unknown };
  const tokens = p === "claude" ? readClaudeUsage(b.usage) : readGeminiUsage(b.usageMetadata);
  if (tokens) onUsage?.(typeof b.model === "string" && b.model ? b.model : model, tokens);
  if (p === "claude") {
    const r = readClaudeMessage(body);
    if (r.refused) throw new AiError("refused");
    return r.text;
  }
  const r = readGeminiChunk(body);
  if (r.blocked) throw new AiError("refused");
  return r.text;
}
