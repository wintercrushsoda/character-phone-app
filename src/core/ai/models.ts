import type { ProviderId, ProviderInfo } from "./provider";

/** 모델 목록은 이 파일 한 곳에서만 관리한다. 화면과 (나중에) 서버가 같은 목록을 쓴다. */
export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  claude: {
    id: "claude",
    label: "Claude",
    keyPageUrl: "https://console.anthropic.com/settings/keys",
    limitPageUrl: "https://console.anthropic.com/settings/billing",
    models: [
      { id: "claude-opus-5-5", label: "Opus 5.5" },
      { id: "claude-sonnet-5-5", label: "Sonnet 5.5" },
      { id: "claude-haiku-5-5", label: "Haiku 5.5" },
    ],
    defaultModelId: "claude-opus-5-5",
  },
  gemini: {
    id: "gemini",
    label: "Gemini",
    keyPageUrl: "https://aistudio.google.com/apikey",
    limitPageUrl: "https://aistudio.google.com/apikey",
    // Gemini는 모델이 자주 바뀌어서 목록을 정해 두지 않는다. 키를 확인할 때 Google에서 받아 온다.
    models: [],
    defaultModelId: "",
  },
};

export function getProvider(id: ProviderId): ProviderInfo {
  return PROVIDERS[id];
}
