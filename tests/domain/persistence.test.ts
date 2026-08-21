import { describe, expect, it } from "vitest";
import {
  createFreshUserState,
  parseLocalState,
  serializePersistedState,
} from "@/domain/persistence";
import { emptyDemoState } from "@/domain/stage1-store";

describe("stage one persistence", () => {
  it("round-trips the persisted state without runtime notices", () => {
    const raw = serializePersistedState(emptyDemoState);
    const restored = parseLocalState(raw);

    expect(restored).not.toBeNull();
    expect(restored?.rawEntries).toEqual([]);
    expect(restored).not.toHaveProperty("notice");
  });

  it("rejects malformed local state instead of overwriting the app", () => {
    expect(parseLocalState("not-json")).toBeNull();
    expect(parseLocalState(JSON.stringify({ version: 2, state: {} }))).toBeNull();
  });

  it("creates a completely blank first-use state for a signed-in user", () => {
    const state = createFreshUserState("user-123");

    expect(state.rawEntries).toEqual([]);
    expect(state.workItems).toEqual([]);
    expect(state.reports).toEqual([]);
    expect(state.projects).toEqual([]);
    expect(state.preferences).toEqual([]);
  });

  it("migrates an older snapshot by adding empty conversation and summary archives", () => {
    const legacyState = JSON.parse(serializePersistedState(emptyDemoState)) as {
      version: 1;
      state: Record<string, unknown>;
    };
    delete legacyState.state.conversationMessages;
    delete legacyState.state.historicalSummaries;

    const restored = parseLocalState(JSON.stringify(legacyState));

    expect(restored?.conversationMessages).toEqual([]);
    expect(restored?.historicalSummaries).toEqual([]);
  });
});
