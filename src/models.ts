import type { ProviderModelConfig } from "@earendil-works/pi-coding-agent";

export const MISTRAL_PROVIDER_ID = "mistral";
export const MISTRAL_SUBSCRIPTION_PROVIDER_ID = "mistral-subscription";
export const MISTRAL_API_ID = "mistral-conversations";
export const MISTRAL_BASE_URL = "https://api.mistral.ai";

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } as const;
const TEXT_AND_IMAGE_INPUT = ["text", "image"] as const;
const TEXT_INPUT = ["text"] as const;
// Maps Pi thinking levels to Mistral's `reasoning_effort` values. Levels a model
// rejects are null, so Pi only offers what the API accepts.
const MISTRAL_THINKING_LEVEL_MAP = {
  off: "none",
  minimal: null,
  low: null,
  medium: null,
  high: "high",
  xhigh: null,
  max: null,
} as const;
// Mistral documents low, medium and high for Large 4 and rejects none, so off is not offered.
const LARGE_4_THINKING_LEVEL_MAP = {
  off: null,
  minimal: null,
  low: "low",
  medium: "medium",
  high: "high",
  xhigh: null,
  max: null,
} as const;
// Mistral documents low, high and max for GLM 5.3, and no none, so off is not offered.
const GLM_THINKING_LEVEL_MAP = {
  off: null,
  minimal: null,
  low: "low",
  medium: null,
  high: "high",
  xhigh: null,
  max: "max",
} as const;

function model(
  id: string,
  name: string,
  contextWindow: number,
  maxTokens: number,
  reasoning: boolean,
  input: readonly ("text" | "image")[],
): Extract<ProviderModelConfig, { reasoning: boolean }> {
  return {
    id,
    api: MISTRAL_API_ID,
    name,
    reasoning,
    ...(reasoning ? { thinkingLevelMap: MISTRAL_THINKING_LEVEL_MAP } : {}),
    input: [...input],
    cost: { ...ZERO_COST },
    contextWindow,
    maxTokens,
  };
}

// The model card publishes no output limit, so 32k is a conservative local cap.
// The context window is the one Mistral Vibe uses.
function large4(id: string, name: string) {
  return {
    ...model(id, name, 1_048_576, 32_768, true, TEXT_AND_IMAGE_INPUT),
    thinkingLevelMap: LARGE_4_THINKING_LEVEL_MAP,
  };
}

// Models of the deprecated `mistral-subscription` provider, which keeps saved
// settings and sessions working. New models belong to the `mistral` provider,
// where Pi's catalog supplies them. Pi sends each ID verbatim to Mistral and
// uses thinkingLevelMap to set reasoning_effort.
export const MODELS = [
  model("mistral-medium-3.5", "Mistral Medium 3.5 (Mistral subscription)", 262144, 262144, true, TEXT_AND_IMAGE_INPUT),
  model("mistral-medium-latest", "Mistral Medium (Mistral subscription)", 262144, 262144, true, TEXT_AND_IMAGE_INPUT),
  model("mistral-small-latest", "Mistral Small 4 (Mistral subscription)", 256000, 256000, true, TEXT_AND_IMAGE_INPUT),
  large4("mistral-large-4", "Mistral Large 4 (Mistral subscription)"),
  // Mistral serves Large 4 under this alias.
  large4("mistral-large-latest", "Mistral Large (Mistral subscription)"),
  model("ministral-14b-2512", "Ministral 3 14B (Mistral subscription)", 262144, 262144, false, TEXT_AND_IMAGE_INPUT),
  model("ministral-8b-2512", "Ministral 3 8B (Mistral subscription)", 262144, 262144, false, TEXT_AND_IMAGE_INPUT),
  model("ministral-3b-2512", "Ministral 3 3B (Mistral subscription)", 262144, 262144, false, TEXT_AND_IMAGE_INPUT),
  model("devstral-small-latest", "Devstral Small (Mistral subscription)", 128000, 128000, false, TEXT_INPUT),
  // Z.ai models hosted by Mistral.
  {
    ...model("zai-glm-5-3", "GLM 5.3 (Mistral subscription)", 1_048_576, 128_000, true, TEXT_INPUT),
    thinkingLevelMap: GLM_THINKING_LEVEL_MAP,
  },
  {
    ...model(
      "zai-glm-5-3-flash",
      "GLM 5.3 Flash (Mistral subscription)",
      1_048_576,
      128_000,
      true,
      TEXT_AND_IMAGE_INPUT,
    ),
    thinkingLevelMap: GLM_THINKING_LEVEL_MAP,
  },
] as const;
