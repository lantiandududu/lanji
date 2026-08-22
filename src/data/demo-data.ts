import type {
  FollowupMessage,
  Project,
  RawEntry,
  Report,
  ReportVersion,
  WritingPreference,
} from "@/domain/types";
import { dailyReportExample, weeklyReportExample } from "./report-examples";
import { testCases } from "./test-cases";

export const demoProjects: Project[] = [
  {
    id: "project-lanji",
    userId: "demo-user",
    name: "岚迹",
    description: "个人工作证据账本",
    status: "active",
    createdAt: "2026-08-18T01:00:00.000Z",
    updatedAt: "2026-08-20T01:00:00.000Z",
  },
  {
    id: "project-onboarding",
    userId: "demo-user",
    name: "入职准备",
    description: "入职材料与第一周计划",
    status: "active",
    createdAt: "2026-08-18T01:00:00.000Z",
    updatedAt: "2026-08-20T01:00:00.000Z",
  },
];

export const demoRawEntries: RawEntry[] = [
  {
    id: testCases[0].rawEntryId,
    userId: "demo-user",
    entryDate: "2026-08-20",
    rawText: testCases[0].input,
    attachments: [],
    processingStatus: "processed",
    createdAt: "2026-08-20T09:30:00.000Z",
    updatedAt: "2026-08-20T09:31:00.000Z",
  },
  {
    id: testCases[1].rawEntryId,
    userId: "demo-user",
    entryDate: "2026-08-19",
    rawText: testCases[1].input,
    attachments: [],
    processingStatus: "processed",
    createdAt: "2026-08-19T09:30:00.000Z",
    updatedAt: "2026-08-19T09:31:00.000Z",
  },
];

export const demoWorkItems = [
  ...testCases[0].expectedItems,
  ...testCases[1].expectedItems.map((item) => ({
    ...item,
    createdAt: "2026-08-19T09:30:00.000Z",
    updatedAt: "2026-08-19T09:30:00.000Z",
  })),
];

export const demoFollowups: FollowupMessage[] = [
  {
    id: "followup-login-1",
    workItemId: "case-1-item-3",
    round: 1,
    question: "登录异常目前是否已经解决或验证？",
    answer: null,
    status: "pending",
    createdAt: "2026-08-20T09:31:00.000Z",
  },
];

export const demoReports: Report[] = [
  {
    id: "daily-2026-08-20",
    userId: "demo-user",
    reportType: "daily",
    periodStart: "2026-08-20",
    periodEnd: "2026-08-20",
    status: "draft",
    confirmedAt: null,
    createdAt: "2026-08-20T10:00:00.000Z",
    updatedAt: "2026-08-20T10:00:00.000Z",
  },
  {
    id: "daily-2026-08-19",
    userId: "demo-user",
    reportType: "daily",
    periodStart: "2026-08-19",
    periodEnd: "2026-08-19",
    status: "confirmed",
    confirmedAt: "2026-08-19T10:15:00.000Z",
    createdAt: "2026-08-19T10:00:00.000Z",
    updatedAt: "2026-08-19T10:15:00.000Z",
  },
  {
    id: "weekly-2026-w34",
    userId: "demo-user",
    reportType: "weekly",
    periodStart: "2026-08-17",
    periodEnd: "2026-08-21",
    status: "draft",
    confirmedAt: null,
    createdAt: "2026-08-20T10:30:00.000Z",
    updatedAt: "2026-08-20T10:30:00.000Z",
  },
];

export const demoReportVersions: ReportVersion[] = [
  {
    id: "daily-version-1",
    reportId: "daily-2026-08-20",
    versionNumber: 1,
    factContent: dailyReportExample.factContent,
    briefingContent: dailyReportExample.briefingContent,
    sourceItemIds: dailyReportExample.sourceItemIds,
    generatedBy: "ai",
    createdAt: "2026-08-20T10:00:00.000Z",
  },
  {
    id: "daily-19-version-1",
    reportId: "daily-2026-08-19",
    versionNumber: 1,
    factContent: "进行中事项\n- 联调日报接口：与后端联调日报接口（进行中）；下一步：继续核对返回字段",
    briefingContent: "联调日报接口：与后端联调日报接口；下一步继续核对返回字段。",
    sourceItemIds: ["case-2-item-1"],
    generatedBy: "user",
    createdAt: "2026-08-19T10:15:00.000Z",
  },
  {
    id: "weekly-version-1",
    reportId: "weekly-2026-w34",
    versionNumber: 1,
    factContent: weeklyReportExample.factContent,
    briefingContent: weeklyReportExample.briefingContent,
    sourceItemIds: weeklyReportExample.sourceItemIds,
    generatedBy: "ai",
    createdAt: "2026-08-20T10:30:00.000Z",
  },
];

export const demoPreferences: WritingPreference[] = [
  {
    id: "preference-1",
    userId: "demo-user",
    preferenceType: "wording",
    content: "删除没有事实支撑的空泛总结",
    source: "edit_diff",
    status: "candidate",
    createdAt: "2026-08-20T10:20:00.000Z",
    updatedAt: "2026-08-20T10:20:00.000Z",
  },
  {
    id: "preference-2",
    userId: "demo-user",
    preferenceType: "tone",
    content: "汇报版保持简洁，不使用夸张价值判断",
    source: "manual",
    status: "enabled",
    createdAt: "2026-08-18T10:20:00.000Z",
    updatedAt: "2026-08-18T10:20:00.000Z",
  },
];
