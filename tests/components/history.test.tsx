import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HistoryView } from "@/components/history-view";
import { DemoProvider, type DemoState } from "@/domain/stage1-store";
import { demoFixtureState } from "../fixtures/demo-state";

function renderHistory(initialState: DemoState = demoFixtureState) {
  return render(
    <DemoProvider initialState={initialState}>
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

  it("generates and archives a monthly work summary from saved conversations", async () => {
    renderHistory();

    fireEvent.click(screen.getByRole("tab", { name: "总结中心" }));
    expect(screen.getByLabelText("总结月份")).toHaveValue("2026-08");
    fireEvent.click(screen.getByRole("button", { name: "生成月报" }));

    expect(await screen.findByRole("heading", { name: "2026年8月工作月报" })).toBeInTheDocument();
    expect(screen.getByText(/2 个记录日、2 段原始工作对话/)).toBeInTheDocument();
    expect(screen.getByText("本地事实版")).toBeInTheDocument();
    expect(screen.getByText("来源映射已保存")).toBeInTheDocument();
  });

  it("indexes attachment names and shows the saved image in the source timeline", async () => {
    const state: DemoState = {
      ...demoFixtureState,
      rawEntries: demoFixtureState.rawEntries.map((entry, index) => index === 0 ? {
        ...entry,
        attachments: [{
          id: "attachment-1",
          name: "日报截图.png",
          mimeType: "image/png",
          size: 2048,
          kind: "image",
          storage: "local",
          storageKey: "attachment-1",
          createdAt: "2026-08-20T09:32:00.000Z",
        }],
      } : entry),
    };
    renderHistory(state);

    fireEvent.change(screen.getByLabelText("搜索历史"), {
      target: { value: "日报截图" },
    });
    expect(screen.getByText(/1 个附件/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "查看 2026-08-20 详情" }));
    const dialog = screen.getByRole("dialog", { name: "记录详情" });
    expect(within(dialog).getByText("日报截图.png")).toBeInTheDocument();
    expect(await within(dialog).findByText("本机文件暂不可读取")).toBeInTheDocument();
  });
});
