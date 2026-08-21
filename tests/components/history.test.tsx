import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HistoryView } from "@/components/history-view";
import { DemoProvider } from "@/domain/stage1-store";
import { demoFixtureState } from "../fixtures/demo-state";

function renderHistory() {
  return render(
    <DemoProvider initialState={demoFixtureState}>
      <HistoryView />
    </DemoProvider>,
  );
}

describe("HistoryView", () => {
  it("filters raw records by keyword and clears an empty result", () => {
    renderHistory();

    fireEvent.change(screen.getByLabelText("搜索历史"), {
      target: { value: "联调" },
    });
    expect(screen.getByText(/下午和后端联调日报接口/)).toBeInTheDocument();
    expect(screen.queryByText(/今天和研发对了首页需求/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("搜索历史"), {
      target: { value: "不存在的记录" },
    });
    expect(screen.getByText("没有符合条件的记录")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
    expect(screen.getByText(/今天和研发对了首页需求/)).toBeInTheDocument();
  });

  it("switches to calendar view and opens a traceable detail panel", () => {
    renderHistory();

    fireEvent.click(screen.getByRole("button", { name: "日历视图" }));
    expect(screen.getByLabelText("2026年8月历史日历")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "列表视图" }));
    fireEvent.click(screen.getByRole("button", { name: "查看 2026-08-20 详情" }));

    const panel = screen.getByRole("dialog", { name: "记录详情" });
    expect(within(panel).getByText("原始输入")).toBeInTheDocument();
    expect(within(panel).getByText("AI 整理摘要")).toBeInTheDocument();
    expect(within(panel).getByText("版本时间线")).toBeInTheDocument();
    expect(within(panel).getAllByText(/来源 ID/).length).toBeGreaterThan(0);
  });
});
