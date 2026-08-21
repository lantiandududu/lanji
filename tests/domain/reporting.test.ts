import { describe, expect, it } from "vitest";
import {
  createDailyReport,
  createWeeklyReport,
  findUnsupportedClaims,
  shouldAskFollowup,
  validateSourceIds,
} from "@/domain/reporting";
import type { Report, ReportVersion, WorkItem } from "@/domain/types";

const baseItem: WorkItem = {
  id: "item-confirmed",
  userId: "demo-user",
  rawEntryId: "raw-1",
  projectId: "project-lanji",
  title: "对齐首页需求",
  workType: "需求协作",
  goal: "明确首页首版范围",
  action: "与研发确认首页交互和验收口径",
  progressStatus: "completed",
  result: "需求范围已确认",
  collaborators: ["研发"],
  blockers: null,
  nextStep: "跟进开发进度",
  tags: ["首页"],
  evidence: ["需求评审记录"],
  missingFields: [],
  confidence: 0.94,
  confirmationStatus: "confirmed",
  createdAt: "2026-08-20T09:30:00.000Z",
  updatedAt: "2026-08-20T09:35:00.000Z",
};

describe("createDailyReport", () => {
  it("uses only confirmed work items", () => {
    const draft = createDailyReport([
      baseItem,
      { ...baseItem, id: "item-pending", confirmationStatus: "pending" },
      { ...baseItem, id: "item-ignored", confirmationStatus: "ignored" },
    ]);

    expect(draft.sourceItemIds).toEqual(["item-confirmed"]);
    expect(draft.factContent).toContain("对齐首页需求");
  });

  it("returns an empty-state warning when no item is confirmed", () => {
    const draft = createDailyReport([
      { ...baseItem, confirmationStatus: "pending" },
    ]);

    expect(draft.sourceItemIds).toEqual([]);
    expect(draft.warnings).toContain("今天的工作对话尚未结束，暂不能生成日报正文。");
  });

  it("does not surface non-critical taxonomy fields as blocking questions", () => {
    const draft = createDailyReport([
      { ...baseItem, missingFields: ["workType", "goal", "result"] },
    ]);

    expect(draft.warnings).toEqual([]);
  });

  it("formats the submit version with identity, core work, completion and next plan", () => {
    const draft = createDailyReport([baseItem], {
      reportDate: "2026-08-20",
      chineseName: "测试用户",
      englishName: "Example",
    });

    expect(draft.briefingContent).toBe(`日报（2026.8.20）｜测试用户 Example

今日核心：对齐首页需求。

一、今日完成

1. 对齐首页需求
与研发确认首页交互和验收口径；当前结果：需求范围已确认。

二、明日计划

1. 对齐首页需求：跟进开发进度。`);
  });

  it("renders a locally configurable template without changing source facts", () => {
    const draft = createDailyReport([baseItem], {
      reportDate: "2026-08-20",
      dailyTemplate: `日期：{date}\n{completed}\n计划\n{plans}\n核心：{core}`,
    });

    expect(draft.briefingContent).toContain("日期：2026.8.20");
    expect(draft.briefingContent).toContain("1. 对齐首页需求");
    expect(draft.briefingContent).toContain("计划\n1. 对齐首页需求：跟进开发进度。");
    expect(draft.briefingContent).toContain("核心：对齐首页需求");
  });
});

describe("follow-up rules", () => {
  it("asks when an accuracy-critical field is missing", () => {
    expect(
      shouldAskFollowup(
        { ...baseItem, missingFields: ["resultObject"] },
        0,
      ),
    ).toBe(true);
  });

  it("stops after two rounds", () => {
    expect(
      shouldAskFollowup(
        { ...baseItem, missingFields: ["resultObject"] },
        2,
      ),
    ).toBe(false);
  });
});

describe("fact boundary checks", () => {
  it("flags numbers that do not occur in the sources", () => {
    expect(
      findUnsupportedClaims("首页改版使效率提升 30%。", ["完成首页原型调整。"]),
    ).toContain("30%");
  });

  it("flags strong result claims that do not occur in the sources", () => {
    expect(
      findUnsupportedClaims("登录问题已解决并完成闭环。", ["排查登录异常。"]),
    ).toEqual(expect.arrayContaining(["已解决", "完成闭环"]));
  });

  it("accepts source IDs only when every ID exists", () => {
    expect(validateSourceIds(["item-1", "item-2"], ["item-1", "item-2"])).toBe(
      true,
    );
    expect(validateSourceIds(["item-1", "missing"], ["item-1", "item-2"])).toBe(
      false,
    );
  });
});

describe("createWeeklyReport", () => {
  it("uses only confirmed daily reports", () => {
    const confirmedReport: Report = {
      id: "daily-confirmed",
      userId: "demo-user",
      reportType: "daily",
      periodStart: "2026-08-18",
      periodEnd: "2026-08-18",
      status: "confirmed",
      confirmedAt: "2026-08-18T11:00:00.000Z",
      createdAt: "2026-08-18T10:00:00.000Z",
      updatedAt: "2026-08-18T11:00:00.000Z",
    };
    const version: ReportVersion = {
      id: "version-confirmed",
      reportId: "daily-confirmed",
      versionNumber: 1,
      factContent: "岚迹：首页需求范围已确认。",
      briefingContent: "围绕首页首版范围，完成需求确认。",
      sourceItemIds: ["item-confirmed"],
      generatedBy: "user",
      createdAt: "2026-08-18T11:00:00.000Z",
    };

    const draft = createWeeklyReport([
      { report: confirmedReport, version },
      {
        report: {
          ...confirmedReport,
          id: "daily-draft",
          status: "draft",
          confirmedAt: null,
        },
        version: { ...version, id: "version-draft", reportId: "daily-draft" },
      },
    ]);

    expect(draft.sourceReportIds).toEqual(["daily-confirmed"]);
    expect(draft.sourceItemIds).toEqual(["item-confirmed"]);
    expect(draft.factContent).toContain("首页需求范围已确认");
  });
});
