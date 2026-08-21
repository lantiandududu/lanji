import { z } from "zod";
import {
  followupMessageSchema,
  projectSchema,
  rawEntrySchema,
  reportSchema,
  reportVersionSchema,
  workItemSchema,
  writingPreferenceSchema,
} from "./schemas";
import type { DemoState } from "./stage1-store";

// v3 intentionally starts from a blank ledger. Older prototype and QA keys are
// left untouched so their data remains recoverable instead of being deleted.
export const LOCAL_STATE_KEY = "lanji:state:v5";

export const persistedDemoStateSchema = z
  .object({
    rawEntries: z.array(rawEntrySchema),
    workItems: z.array(workItemSchema),
    followups: z.array(followupMessageSchema),
    reports: z.array(reportSchema),
    reportVersions: z.array(reportVersionSchema),
    projects: z.array(projectSchema),
    preferences: z.array(writingPreferenceSchema),
  })
  .strict();

const persistedEnvelopeSchema = z
  .object({
    version: z.literal(1),
    state: persistedDemoStateSchema,
  })
  .strict();

export type PersistedDemoState = z.infer<typeof persistedDemoStateSchema>;

export function toPersistedState(state: DemoState): PersistedDemoState {
  return persistedDemoStateSchema.parse({
    rawEntries: state.rawEntries,
    workItems: state.workItems,
    followups: state.followups,
    reports: state.reports,
    reportVersions: state.reportVersions,
    projects: state.projects,
    preferences: state.preferences,
  });
}

export function serializePersistedState(state: DemoState): string {
  return JSON.stringify({ version: 1, state: toPersistedState(state) });
}

export function parsePersistedState(value: unknown): PersistedDemoState | null {
  const parsed = persistedDemoStateSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseLocalState(raw: string | null): PersistedDemoState | null {
  if (!raw) return null;
  try {
    const parsed = persistedEnvelopeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.state : null;
  } catch {
    return null;
  }
}

export function withRuntimeState(state: PersistedDemoState): DemoState {
  return { ...state, notice: null };
}

export function createFreshUserState(userId: string): PersistedDemoState {
  void userId;
  return {
    rawEntries: [],
    workItems: [],
    followups: [],
    reports: [],
    reportVersions: [],
    projects: [],
    preferences: [],
  };
}
