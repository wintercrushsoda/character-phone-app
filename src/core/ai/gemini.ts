import type { ChatPrompt } from "./prompt";
import { type AiErrorKind, type Depth, kindFromStatus, type ModelOption } from "./provider";

/** Gemini API 주소. 화면에서 바로 부른다 */
export const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

/**
 * 생각 깊이 → Gemini의 thinkingLevel. "보통"은 보내지 않아 모델 기본값을 쓴다
 * (모델마다 받는 값이 달라서, 모든 모델이 받는 low·high만 쓴다).
 */
export function geminiThinking(depth: Depth): { thinkingLevel: "low" | "high" } | undefined {
  if (depth === "off") return { thinkingLevel: "low" };
  if (depth === "deep") return { thinkingLevel: "high" };
  return undefined;
}

/** streamGenerateContent에 보내는 본문 */
export function geminiBody(prompt: ChatPrompt, depth: Depth) {
  const contents = prompt.turns.map((t, i) => {
    const last = i === prompt.turns.length - 1;
    const images = (t.images ?? []).map((img) => ({
      inlineData: { mimeType: img.mediaType, data: img.data },
    }));
    return {
      role: t.role === "assistant" ? "model" : "user",
      parts: [
        ...images,
        { text: last && prompt.context ? `${t.text}\n\n${prompt.context}` : t.text },
      ],
    };
  });
  const thinkingConfig = geminiThinking(depth);
  return {
    systemInstruction: { parts: [{ text: prompt.system }] },
    contents,
    ...(thinkingConfig ? { generationConfig: { thinkingConfig } } : {}),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/**
 * 스트림 한 조각(JSON)에서 글을 꺼낸다. 생각(thought) 조각은 빼고,
 * 안전 규칙으로 막혔으면 blocked가 true.
 */
export function readGeminiChunk(chunk: unknown): { text: string; blocked: boolean } {
  if (!isRecord(chunk)) return { text: "", blocked: false };
  const feedback = chunk.promptFeedback;
  let blocked = isRecord(feedback) && typeof feedback.blockReason === "string";
  let text = "";
  for (const c of list(chunk.candidates)) {
    if (!isRecord(c)) continue;
    if (c.finishReason === "SAFETY" || c.finishReason === "PROHIBITED_CONTENT") blocked = true;
    const content = c.content;
    if (!isRecord(content)) continue;
    for (const part of list(content.parts)) {
      if (isRecord(part) && typeof part.text === "string" && part.thought !== true) {
        text += part.text;
      }
    }
  }
  return { text, blocked };
}

/** 오류 응답(상태 번호 + 본문)을 오류 종류로. 틀린 키는 400으로도 온다 */
export function geminiErrorKind(status: number, body: unknown): AiErrorKind {
  const err = isRecord(body) ? body.error : undefined;
  if (isRecord(err)) {
    for (const d of list(err.details)) {
      if (isRecord(d) && d.reason === "API_KEY_INVALID") return "key";
    }
  }
  return kindFromStatus(status);
}

/** 모델 이름의 버전 숫자 ("gemini-4-neon" → 4, "gemini-3.5-flash" → 3.5). 없으면 0 */
function versionOf(id: string): number {
  const m = /^gemini-(\d+(?:\.\d+)?)-/.exec(id);
  return m ? Number(m[1]) : 0;
}

/** 대화에 쓰지 않는 모델 (그림·음성·임베딩 등) */
const NOT_CHAT = /image|tts|audio|embed|live|vision|robotics|computer|aqa|learnlm|native/i;

/**
 * 모델 목록 API 응답 → 설정 화면 목록. 대화용 Gemini 3 이상만 남기고,
 * 정식판(미리보기 아님) → 높은 버전 순으로 둔다. 첫 번째가 기본.
 */
export function geminiModelsFrom(body: unknown): ModelOption[] {
  const out: (ModelOption & { v: number; preview: boolean })[] = [];
  for (const m of list(isRecord(body) ? body.models : undefined)) {
    if (!isRecord(m) || typeof m.name !== "string") continue;
    const id = m.name.replace(/^models\//, "");
    const methods = list(m.supportedGenerationMethods);
    if (!id.startsWith("gemini-") || !methods.includes("generateContent")) continue;
    if (NOT_CHAT.test(id) || versionOf(id) < 3) continue;
    const label = typeof m.displayName === "string" && m.displayName ? m.displayName : id;
    out.push({ id, label, v: versionOf(id), preview: /preview|exp/i.test(id) });
  }
  out.sort(
    (a, b) => Number(a.preview) - Number(b.preview) || b.v - a.v || a.id.localeCompare(b.id, "en"),
  );
  return out.map(({ id, label }) => ({ id, label }));
}
