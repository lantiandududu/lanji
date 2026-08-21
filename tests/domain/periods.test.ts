import { describe, expect, it } from "vitest";
import {
  addDays,
  dailyReportId,
  getWeekPeriod,
  reportPeriodFromId,
  weeklyReportId,
} from "@/domain/periods";

describe("report periods", () => {
  it("builds stable daily and weekly report identities", () => {
    expect(dailyReportId("2026-08-20")).toBe("daily-2026-08-20");
    expect(getWeekPeriod("2026-08-20")).toEqual({
      start: "2026-08-17",
      end: "2026-08-23",
    });
    expect(weeklyReportId("2026-08-17")).toBe("weekly-2026-08-17");
  });

  it("moves across month boundaries without using UTC dates", () => {
    expect(addDays("2026-08-31", 1)).toBe("2026-09-01");
    expect(reportPeriodFromId("weekly-2026-08-17")).toEqual({
      reportType: "weekly",
      periodStart: "2026-08-17",
      periodEnd: "2026-08-23",
    });
  });
});
