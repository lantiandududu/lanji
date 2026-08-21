import { describe, expect, it } from "vitest";
import {
  AI_SELECTION_KEY,
  aiProviderIdSchema,
  parseAiSelection,
} from "@/domain/ai-config";

describe("AI provider preferences", () => {
  it("accepts the five built-in providers", () => {
    expect(aiProviderIdSchema.options).toEqual([
      "moonshot",
      "deepseek",
      "qwen",
      "openai",
      "gemini",
    ]);
  });

  it("persists only provider and model, never a credential", () => {
    const selection = parseAiSelection(
      JSON.stringify({ providerId: "deepseek", model: "deepseek-chat" }),
    );
    expect(selection).toEqual({ providerId: "deepseek", model: "deepseek-chat" });
    expect(selection).not.toHaveProperty("apiKey");
    expect(AI_SELECTION_KEY).toBe("lanji:ai-selection:v1");
  });

  it("rejects unknown providers and malformed selections", () => {
    expect(parseAiSelection(JSON.stringify({ providerId: "custom", model: "x" }))).toBeNull();
    expect(parseAiSelection("not-json")).toBeNull();
  });
});
