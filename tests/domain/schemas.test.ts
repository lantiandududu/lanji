import { describe, expect, it } from "vitest";
import {
  rawEntrySchema,
  reportVersionSchema,
  workItemSchema,
} from "@/domain/schemas";

const validWorkItem = {
  id: "item-1",
  userId: "demo-user",
  rawEntryId: "raw-1",
  projectId: "project-lanji",
  title: "对齐首页需求",
  workType: "需求协作",
  goal: "明确首页首版范围",
  action: "与研发逐项确认首页交互和验收口径",
  progressStatus: "completed",
  result: "需求范围已确认",
  collaborators: ["研发"],
  blockers: null,
  nextStep: "跟进开发进度",
  tags: ["首页", "需求"],
  evidence: ["需求评审记录"],
  missingFields: [],
  confidence: 0.94,
  confirmationStatus: "confirmed",
  createdAt: "2026-08-20T09:30:00.000Z",
  updatedAt: "2026-08-20T09:35:00.000Z",
} as const;

describe("workItemSchema", () => {
  it("accepts null for facts the user did not provide", () => {
    const parsed = workItemSchema.parse({
      ...validWorkItem,
      goal: null,
      result: null,
      blockers: null,
      nextStep: null,
      missingFields: ["goal", "result", "nextStep"],
    });

    expect(parsed.result).toBeNull();
    expect(parsed.missingFields).toContain("result");
  });

  it("rejects an item without its source raw entry", () => {
    expect(() =>
      workItemSchema.parse({ ...validWorkItem, rawEntryId: undefined }),
    ).toThrow();
  });

  it("rejects an item without an action", () => {
    expect(() => workItemSchema.parse({ ...validWorkItem, action: "" })).toThrow();
  });

  it("rejects confidence outside zero to one", () => {
    expect(() => workItemSchema.parse({ ...validWorkItem, confidence: 1.2 })).toThrow();
  });
});

describe("rawEntrySchema", () => {
  it("keeps the original text and saved status as the fact source", () => {
    const parsed = rawEntrySchema.parse({
      id: "raw-1",
      userId: "demo-user",
      entryDate: "2026-08-20",
      rawText: "今天和研发对了首页需求。",
      processingStatus: "saved",
      createdAt: "2026-08-20T09:30:00.000Z",
      updatedAt: "2026-08-20T09:30:00.000Z",
    });

    expect(parsed.rawText).toBe("今天和研发对了首页需求。");
    expect(parsed.attachments).toEqual([]);
    expect(parsed.processingStatus).toBe("saved");
  });
});

describe("reportVersionSchema", () => {
  it("requires at least one source item for a generated report", () => {
    expect(() =>
      reportVersionSchema.parse({
        id: "version-1",
        reportId: "report-1",
        versionNumber: 1,
        factContent: "今日完成：确认首页需求。",
        briefingContent: "围绕首页首版范围，与研发完成需求确认。",
        sourceItemIds: [],
        generatedBy: "ai",
        createdAt: "2026-08-20T10:00:00.000Z",
      }),
    ).toThrow();
  });
});
