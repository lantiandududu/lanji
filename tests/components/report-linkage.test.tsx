import { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DailyReportView } from "@/components/daily-report-view";
import { WeeklyReportView } from "@/components/weekly-report-view";
import { WorkItemCard } from "@/components/work-item-card";
import { localDateKey } from "@/domain/periods";
import { DemoProvider, type DemoState, useDemo } from "@/domain/stage1-store";

function FlowHarness() {
  const [view, setView] = useState<"work" | "daily" | "weekly">("work");
  const { workItems, confirmItem, ignoreItem, restoreItem } = useDemo();

  return (
    <>
      <nav>
        <button type="button" onClick={() => setView("daily")}>打开日报</button>
        <button type="button" onClick={() => setView("weekly")}>打开周报</button>
      </nav>
      {view === "work" ? (
        <WorkItemCard
          item={workItems[0]}
          onConfirm={() => confirmItem(workItems[0].id)}
          onIgnore={() => ignoreItem(workItems[0].id)}
          onRestore={() => restoreItem(workItems[0].id)}
          onSkipFollowup={() => undefined}
        />
      ) : view === "daily" ? <DailyReportView /> : <WeeklyReportView />}
    </>
  );
}

describe("report linkage", () => {
  it("moves only confirmed work into a daily report, then only a confirmed daily report into the weekly report", () => {
    const date = localDateKey();
    const timestamp = new Date().toISOString();
    const initialState: DemoState = {
      rawEntries: [{
        id: "raw-real-1",
        userId: "local-user",
        entryDate: date,
        rawText: "完成了真实的首条工作记录。",
        attachments: [],
        processingStatus: "processed",
        createdAt: timestamp,
        updatedAt: timestamp,
      }],
      workItems: [{
        id: "item-real-1",
        userId: "local-user",
        rawEntryId: "raw-real-1",
        projectId: null,
        title: "首条真实工作",
        workType: null,
        goal: null,
        action: "完成了真实的首条工作记录。",
        progressStatus: "completed",
        result: "已完成",
        collaborators: [],
        blockers: null,
        nextStep: null,
        tags: [],
        evidence: ["完成了真实的首条工作记录。"],
        missingFields: [],
        confidence: 0.95,
        confirmationStatus: "pending",
        createdAt: timestamp,
        updatedAt: timestamp,
      }],
      followups: [],
      conversationMessages: [],
      historicalSummaries: [],
      reports: [],
      reportVersions: [],
      projects: [],
      preferences: [],
      notice: null,
    };

    const pendingView = render(
      <DemoProvider initialState={initialState}>
        <FlowHarness />
      </DemoProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "打开日报" }));
    expect(screen.getByText("还没有事实来源")).toBeInTheDocument();
    pendingView.unmount();

    render(
      <DemoProvider initialState={initialState}>
        <FlowHarness />
      </DemoProvider>,
    );
    const card = screen.getByTestId("work-item-item-real-1");
    fireEvent.click(within(card).getByRole("button", { name: "确认事项" }));
    fireEvent.click(screen.getByRole("button", { name: "打开日报" }));
    expect(screen.getAllByText("首条真实工作").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "确认最终稿" }));
    fireEvent.click(screen.getByRole("button", { name: "打开周报" }));
    expect(screen.getAllByText("首条真实工作").length).toBeGreaterThan(0);
  });
});
