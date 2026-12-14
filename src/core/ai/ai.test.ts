import { describe, expect, it } from "vitest";
import { claudeEffort } from "./claude";
import { geminiBody, geminiErrorKind, geminiModelsFrom, readGeminiChunk } from "./gemini";
import { CUSTOM_MODEL, kindFromStatus } from "./provider";
import {
  DEFAULT_AI_SETTINGS,
  maskKey,
  modelToSend,
  parseAiSettings,
  pickedModel,
  resetAiChoices,
} from "./settings";

describe("AI 설정", () => {
  it("저장한 글이 없거나 망가졌으면 기본값, 일부만 있으면 나머지는 기본값", () => {
    expect(parseAiSettings(null)).toEqual(DEFAULT_AI_SETTINGS);
    expect(parseAiSettings("{망가짐")).toEqual(DEFAULT_AI_SETTINGS);
    const s = parseAiSettings(JSON.stringify({ provider: "gemini", keys: { gemini: "AIza1" } }));
    expect(s.provider).toBe("gemini");
    expect(s.keys).toEqual({ claude: "", gemini: "AIza1" });
    expect(s.depth).toBe("normal");
  });

  it("고른 모델: 목록에 없으면 기본, 직접 입력이면 입력한 이름", () => {
    const s = DEFAULT_AI_SETTINGS;
    expect(modelToSend(s, "claude")).toBe("claude-opus-5-5");
    expect(modelToSend({ ...s, model: { ...s.model, claude: "없는-모델" } }, "claude")).toBe(
      "claude-opus-5-5",
    );
    const custom = {
      ...s,
      model: { ...s.model, claude: CUSTOM_MODEL },
      custom: { ...s.custom, claude: " my-model " },
    };
    expect(modelToSend(custom, "claude")).toBe("my-model");
    // Gemini는 받아 온 목록이 없으면 직접 입력
    expect(pickedModel(s, "gemini")).toBe(CUSTOM_MODEL);
    const fetched = {
      ...s,
      fetched: { ...s.fetched, gemini: [{ id: "gemini-4-neon", label: "N" }] },
    };
    expect(modelToSend(fetched, "gemini")).toBe("gemini-4-neon");
  });

  it("키는 앞부분과 끝 네 자리만 보인다", () => {
    expect(maskKey("sk-ant-api03-abcdefgh1234a1b2")).toBe("sk-ant-••••••••a1b2");
    expect(maskKey("AIzaSyABCDEFG9xQe")).toBe("AIza••••••••9xQe");
    expect(maskKey("short")).toBe("••••••••");
  });

  it("생각 깊이와 오류 번호", () => {
    expect([claudeEffort("off"), claudeEffort("normal"), claudeEffort("deep")]).toEqual([
      "low",
      "medium",
      "high",
    ]);
    expect([401, 403, 402, 429, 500, 529, 400].map(kindFromStatus)).toEqual([
      "key",
      "key",
      "limit",
      "limit",
      "busy",
      "busy",
      "other",
    ]);
  });
});

describe("Gemini", () => {
  const prompt = {
    system: "지시문",
    turns: [
      { role: "user" as const, text: "안녕" },
      { role: "assistant" as const, text: "응" },
      { role: "user" as const, text: "뭐 해" },
    ],
    context: "[지금: 밤]",
  };

  it("요청 본문: 역할 이름을 바꾸고 마지막 말에 지금 시각을 붙인다", () => {
    const body = geminiBody(prompt, "normal");
    expect(body.contents.map((c) => c.role)).toEqual(["user", "model", "user"]);
    expect(body.contents[2]?.parts[0]).toEqual({ text: "뭐 해\n\n[지금: 밤]" });
    expect("generationConfig" in body).toBe(false);
    expect(geminiBody(prompt, "deep").generationConfig?.thinkingConfig).toEqual({
      thinkingLevel: "high",
    });
  });

  it("사진은 글보다 앞에 inlineData로 (C-07)", () => {
    const withPhoto = {
      ...prompt,
      turns: [
        {
          role: "user" as const,
          text: "이거 봐",
          images: [{ mediaType: "image/jpeg" as const, data: "QUJD" }],
        },
      ],
    };
    const parts = geminiBody(withPhoto, "normal").contents[0]?.parts ?? [];
    expect(parts[0]).toEqual({ inlineData: { mimeType: "image/jpeg", data: "QUJD" } });
    expect(parts[1]).toEqual({ text: "이거 봐\n\n[지금: 밤]" });
  });

  it("스트림 조각에서 생각은 빼고 글만, 막힌 답은 표시", () => {
    const chunk = {
      candidates: [{ content: { parts: [{ text: "생각", thought: true }, { text: "헐" }] } }],
    };
    expect(readGeminiChunk(chunk)).toEqual({ text: "헐", blocked: false });
    expect(readGeminiChunk({ promptFeedback: { blockReason: "SAFETY" } }).blocked).toBe(true);
    expect(readGeminiChunk("이상한 값")).toEqual({ text: "", blocked: false });
  });

  it("틀린 키는 400이어도 key", () => {
    const body = {
      error: { status: "INVALID_ARGUMENT", details: [{ reason: "API_KEY_INVALID" }] },
    };
    expect(geminiErrorKind(400, body)).toBe("key");
    expect(geminiErrorKind(400, {})).toBe("other");
    expect(geminiErrorKind(503, null)).toBe("busy");
  });

  it("모델 목록: 대화용 3 이상만, 정식판 → 높은 버전 순", () => {
    const m = (name: string, methods = ["generateContent"]) => ({
      name: `models/${name}`,
      displayName: name.toUpperCase(),
      supportedGenerationMethods: methods,
    });
    const list = geminiModelsFrom({
      models: [
        m("gemini-2.5-flash"),
        m("gemini-3.5-flash"),
        m("gemini-4-neon-preview"),
        m("gemini-4-carbon"),
        m("gemini-4-flash-image"),
        m("text-embedding-004", ["embedContent"]),
      ],
    });
    expect(list.map((x) => x.id)).toEqual([
      "gemini-4-carbon",
      "gemini-3.5-flash",
      "gemini-4-neon-preview",
    ]);
    expect(list[0]?.label).toBe("GEMINI-4-CARBON");
  });
});

describe("resetAiChoices", () => {
  it("모델·직접 입력·생각 깊이만 처음으로, 키와 회사는 그대로", () => {
    const s = {
      ...DEFAULT_AI_SETTINGS,
      provider: "gemini" as const,
      keys: { claude: "", gemini: "g-key" },
      model: { claude: "x", gemini: "y" },
      custom: { claude: "c", gemini: "d" },
      depth: "deep" as const,
    };
    const r = resetAiChoices(s);
    expect(r.provider).toBe("gemini");
    expect(r.keys).toEqual(s.keys);
    expect(r.model).toEqual(DEFAULT_AI_SETTINGS.model);
    expect(r.custom).toEqual(DEFAULT_AI_SETTINGS.custom);
    expect(r.depth).toBe("normal");
  });
});
