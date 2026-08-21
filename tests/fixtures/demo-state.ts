import {
  demoFollowups,
  demoPreferences,
  demoProjects,
  demoRawEntries,
  demoReports,
  demoReportVersions,
  demoWorkItems,
} from "@/data/demo-data";
import type { DemoState } from "@/domain/stage1-store";

// Tests may use explicit fixtures. Runtime first-use state must remain blank.
export const demoFixtureState: DemoState = {
  rawEntries: demoRawEntries,
  workItems: demoWorkItems,
  followups: demoFollowups,
  conversationMessages: [],
  historicalSummaries: [],
  reports: demoReports,
  reportVersions: demoReportVersions,
  projects: demoProjects,
  preferences: demoPreferences,
  notice: null,
};
