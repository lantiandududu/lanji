import { describe, expect, it } from "vitest";
import { testCases } from "@/data/test-cases";
import {
  createMockExtraction,
  extractionRequestSchema,
  materializeExtraction,
} from "@/domain/extraction";
import type { RawEntry } from "@/domain/types";

const rawEntry: RawEntry = {
  id: "raw-test",
  userId: "user-test",
  entryDate: "2026-08-20",
  rawText: testCases[0].input,
  attachments: [],
  processingStatus: "saved",
  createdAt: "2026-08-20T09:00:00.000Z",
  updatedAt: "2026-08-20T09:00:00.000Z",
};

describe("work entry extraction", () => {
  it("keeps the deterministic fallback aligned with the fact-boundary fixture", () => {
    const draft = createMockExtraction(testCases[0].input);

    expect(draft.items).toHaveLength(3);
    expect(draft.items.map((item) => item.title)).toEqual([
      "对齐首页需求",
      "修改首页原型",
      "处理登录异常",
    ]);
    expect(draft.questions).toEqual([
      { itemIndex: 2, question: "登录异常目前是否已经解决或验证？" },
    ]);
  });

  it("does not invent a completed result for unknown text", () => {
    const draft = createMockExtraction("和同事讨论了新方案，后续结果还没确认。");

    expect(draft.items).toHaveLength(1);
    expect(draft.items[0].result).toBeNull();
    expect(draft.items[0].progressStatus).toBe("pending_review");
    expect(draft.items[0].missingFields).toContain("result");
  });

  it("adds traceable ids without letting the model decide confirmation", () => {
    const result = materializeExtraction(
      rawEntry,
      createMockExtraction(rawEntry.rawText),
      "2026-08-20T10:00:00.000Z",
    );

    expect(result.items[0].rawEntryId).toBe(rawEntry.id);
    expect(result.items[0].userId).toBe(rawEntry.userId);
    expect(result.items.every((item) => item.confirmationStatus === "pending")).toBe(true);
    expect(result.followups[0].workItemId).toBe("raw-test-item-3");
  });

  it("filters model questions that do not affect factual accuracy", () => {
    const draft = createMockExtraction("完成了工作台改版，自动化测试全部通过。");
    draft.items[0].missingFields = ["workType", "goal"];
    draft.questions = [
      { itemIndex: 0, question: "这属于什么工作类型，具体目标是什么？" },
    ];

    const result = materializeExtraction(rawEntry, draft);

    expect(result.followups).toHaveLength(0);
  });

  it("accepts a built-in provider and selected model with the raw entry", () => {
    const request = extractionRequestSchema.parse({
      rawEntry,
      providerId: "qwen",
      model: "qwen-plus",
    });

    expect(request.providerId).toBe("qwen");
    expect(request.model).toBe("qwen-plus");
  });
});
