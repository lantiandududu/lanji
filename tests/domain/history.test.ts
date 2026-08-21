import { describe, expect, it } from "vitest";
import {
  buildConversationTimeline,
  createLocalHistoricalSummary,
  getMonthPeriod,
  getYearPeriod,
  renderHistoricalSummary,
} from "@/domain/history";
import {
  demoFollowups,
  demoProjects,
  demoRawEntries,
  demoWorkItems,
} from "@/data/demo-data";

describe("long-term work history", () => {
  it("reconstructs legacy work conversations without losing raw evidence", () => {
    const timeline = buildConversationTimeline(
      demoRawEntries,
      demoWorkItems,
      demoFollowups,
      [],
    );

    expect(timeline.some((message) =>
      message.role === "user" && message.content === demoRawEntries[0].rawText,
    )).toBe(true);
    expect(timeline.some((message) =>
      message.role === "assistant" && message.content.includes("与研发核对首页需求"),
    )).toBe(true);
    expect(timeline.some((message) =>
      message.messageType === "followup_question" && message.content.includes("登录异常"),
    )).toBe(true);
  });

  it("creates a traceable monthly summary from conversations and work items", () => {
    const timeline = buildConversationTimeline(
      demoRawEntries,
      demoWorkItems,
      demoFollowups,
      [],
    );
    const summary = createLocalHistoricalSummary({
      summaryType: "monthly",
      periodStart: "2026-08-01",
      periodEnd: "2026-08-31",
      rawEntries: demoRawEntries,
      workItems: demoWorkItems,
      projects: demoProjects,
      conversationMessages: timeline,
      userId: "demo-user",
      timestamp: "2026-08-21T06:00:00.000Z",
    });

    expect(summary.title).toBe("2026年8月工作月报");
    expect(summary.sourceEntryIds).toHaveLength(2);
    expect(summary.sourceItemIds).toHaveLength(4);
    expect(summary.sourceMessageIds.length).toBeGreaterThan(2);
    expect(renderHistoricalSummary(summary)).toContain("与研发核对首页需求");
    expect(summary.generatedBy).toBe("system");
  });

  it("calculates complete month and year periods", () => {
    expect(getMonthPeriod("2028-02")).toEqual({
      start: "2028-02-01",
      end: "2028-02-29",
    });
    expect(getYearPeriod(2026)).toEqual({
      start: "2026-01-01",
      end: "2026-12-31",
    });
  });

  it("does not present activity as an achievement without completion evidence", () => {
    const summary = createLocalHistoricalSummary({
      summaryType: "achievements",
      periodStart: "2026-08-01",
      periodEnd: "2026-08-31",
      rawEntries: demoRawEntries,
      workItems: demoWorkItems.map((item) => ({
        ...item,
        progressStatus: "in_progress" as const,
        result: null,
      })),
      projects: demoProjects,
      conversationMessages: [],
      userId: "demo-user",
      timestamp: "2026-08-21T06:00:00.000Z",
    });

    expect(summary.highlights).toEqual([]);
    expect(summary.sections[0].content).toContain("不包装成功绩");
  });
});
