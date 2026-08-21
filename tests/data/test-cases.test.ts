import { describe, expect, it } from "vitest";
import { testCases } from "@/data/test-cases";
import { workItemSchema } from "@/domain/schemas";
import { createDailyReport } from "@/domain/reporting";

describe("evidence-boundary test cases", () => {
  it("contains exactly ten realistic scenarios", () => {
    expect(testCases).toHaveLength(10);
    expect(new Set(testCases.map((testCase) => testCase.id)).size).toBe(10);
  });

  it("keeps every extracted item traceable to its raw entry", () => {
    for (const testCase of testCases) {
      expect(testCase.input.trim().length).toBeGreaterThan(0);
      expect(testCase.expectedItems.length).toBeGreaterThan(0);
      for (const item of testCase.expectedItems) {
        expect(() => workItemSchema.parse(item)).not.toThrow();
        expect(item.rawEntryId).toBe(testCase.rawEntryId);
      }
    }
  });

  it("defines allowed facts and forbidden claims for every scenario", () => {
    for (const testCase of testCases) {
      expect(testCase.allowedFacts.length).toBeGreaterThan(0);
      expect(testCase.forbiddenClaims.length).toBeGreaterThan(0);
    }
  });

  it("does not introduce each scenario's forbidden claims into the report", () => {
    for (const testCase of testCases) {
      const report = createDailyReport(testCase.expectedItems);
      for (const forbidden of testCase.forbiddenClaims) {
        expect(`${report.factContent}\n${report.briefingContent}`).not.toContain(
          forbidden,
        );
      }
      expect(report.sourceItemIds).toEqual(
        testCase.expectedItems
          .filter((item) => item.confirmationStatus === "confirmed")
          .map((item) => item.id),
      );
    }
  });
});
