import type { Page, Request } from "@playwright/test";

/**
 * 브라우저 테스트용 가짜 AI. 진짜 Anthropic·Google에 보내지 않고, 정해 둔 답을 돌려준다.
 * 진짜 키나 돈이 들지 않는다.
 */

/** 저장해 둔 AI 설정 (앱의 cp.ai.v1과 같은 모양) */
export async function withClaudeKey(page: Page, key = "sk-ant-test-0000000000a1b2") {
  await page.addInitScript((k) => {
    if (!localStorage.getItem("cp.ai.v1")) {
      localStorage.setItem("cp.ai.v1", JSON.stringify({ provider: "claude", keys: { claude: k } }));
    }
  }, key);
}

/** Claude 스트림(SSE) 응답 본문 */
export function claudeStream(text: string, stopReason = "end_turn"): string {
  const ev = (type: string, data: object) =>
    `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  return [
    ev("message_start", {
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 1 },
      },
    }),
    ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } }),
    // 몇 글자씩 나눠 보낸다 (글자가 오는 대로 받는지)
    ...(text.match(/[\s\S]{1,4}/g) ?? []).map((t) =>
      ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: t } }),
    ),
    ev("content_block_stop", { index: 0 }),
    ev("message_delta", {
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: { output_tokens: 20 },
    }),
    ev("message_stop", {}),
  ].join("");
}

/** 다른 주소(AI 회사)에서 온 답을 브라우저가 받아들이게 하는 머리글 */
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

/** delayMs: 그만큼 늦게 답한다 (뒤에서 도는 일을 시험할 때) */
type Reply = { text: string; delayMs?: number } | { status: number };

/**
 * api.anthropic.com을 가짜로 바꾼다. 답장 요청마다 replies를 차례로 쓰고(마지막 것은 반복),
 * 받은 요청은 requests에 모아 둔다. 키 확인(모델 목록)은 good 키만 통과.
 */
export async function mockClaude(
  page: Page,
  replies: Reply[],
  good = "sk-ant-test-0000000000a1b2",
) {
  const requests: Request[] = [];
  let n = 0;
  await page.route("https://api.anthropic.com/**", async (route) => {
    const req = route.request();
    // 다른 주소로 보내기 전 브라우저의 허락 묻기(preflight)
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const key = (await req.allHeaders()).authorization?.replace(/^Bearer /, "");
    const noRetry = { ...CORS, "x-should-retry": "false", "content-type": "application/json" };
    if (req.url().includes("/v1/models")) {
      return key === good
        ? route.fulfill({
            headers: CORS,
            json: { data: [{ id: "claude-opus-5-5" }], has_more: false },
          })
        : route.fulfill({
            status: 401,
            headers: noRetry,
            json: { type: "error", error: { type: "authentication_error", message: "bad key" } },
          });
    }
    requests.push(req);
    const r = replies[Math.min(n++, replies.length - 1)] ?? { status: 500 };
    if ("status" in r) {
      return route.fulfill({
        status: r.status,
        headers: noRetry,
        json: { type: "error", error: { type: "error", message: "mock" } },
      });
    }
    if (r.delayMs) await new Promise((ok) => setTimeout(ok, r.delayMs));
    return route.fulfill({
      status: 200,
      headers: { ...CORS, "content-type": "text/event-stream" },
      body: claudeStream(r.text),
    });
  });
  return requests;
}

/** Gemini 모델 목록·스트림을 가짜로 */
export async function mockGemini(page: Page, text: string) {
  await page.route("https://generativelanguage.googleapis.com/**", async (route) => {
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: CORS });
    }
    const url = route.request().url();
    if (url.includes(":streamGenerateContent")) {
      const chunks = (text.match(/[\s\S]{1,6}/g) ?? []).map(
        (t) =>
          `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`,
      );
      return route.fulfill({
        headers: { "content-type": "text/event-stream" },
        body: chunks.join(""),
      });
    }
    return route.fulfill({
      headers: CORS,
      json: {
        models: [
          {
            name: "models/gemini-4-carbon",
            displayName: "Gemini 4 Carbon",
            supportedGenerationMethods: ["generateContent"],
          },
          {
            name: "models/gemini-4-neon",
            displayName: "Gemini 4 Neon",
            supportedGenerationMethods: ["generateContent"],
          },
        ],
      },
    });
  });
}
