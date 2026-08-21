import { z } from "zod";

export const aiProviderIdSchema = z.enum([
  "moonshot",
  "deepseek",
  "qwen",
  "openai",
  "gemini",
]);

export type AiProviderId = z.infer<typeof aiProviderIdSchema>;

export interface AiProviderPublicInfo {
  id: AiProviderId;
  name: string;
  description: string;
  endpointHost: string;
  docsUrl: string;
  configured: boolean;
  models: string[];
  defaultModel: string;
}

export interface AiSelection {
  providerId: AiProviderId;
  model: string;
}

export const aiSelectionSchema = z
  .object({
    providerId: aiProviderIdSchema,
    model: z.string().trim().min(1).max(160),
  })
  .strict();

export const AI_SELECTION_KEY = "lanji:ai-selection:v1";

export function parseAiSelection(value: string | null): AiSelection | null {
  if (!value) return null;
  try {
    return aiSelectionSchema.parse(JSON.parse(value));
  } catch {
    return null;
  }
}
