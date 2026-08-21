import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReportEditor } from "@/components/report-editor";
import { DemoProvider } from "@/domain/stage1-store";
import { demoFixtureState } from "../fixtures/demo-state";

function renderEditor() {
  return render(
    <DemoProvider initialState={demoFixtureState}>
      <ReportEditor
        reportId="daily-2026-08-20"
        factContent="事实版正文：完成首页需求核对。"
        briefingContent="汇报版正文：围绕首页首版完成需求核对。"
        sourceItemIds={["case-1-item-1", "case-1-item-2"]}
        warnings={["处理登录异常：verificationStatus 待补充"]}
        unconfirmedCount={1}
      />
    </DemoProvider>,
  );
}

describe("ReportEditor", () => {
  beforeEach(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it("switches between fact and briefing versions without losing content", () => {
    renderEditor();

    expect(screen.getByLabelText("报告正文")).toHaveValue(
      "汇报版正文：围绕首页首版完成需求核对。",
    );
    fireEvent.click(screen.getByRole("button", { name: "核对版" }));
    fireEvent.change(screen.getByLabelText("报告正文"), {
      target: { value: "人工修改后的事实版" },
    });

    fireEvent.click(screen.getByRole("button", { name: "提交版" }));
    expect(screen.getByLabelText("报告正文")).toHaveValue(
      "汇报版正文：围绕首页首版完成需求核对。",
    );

    fireEvent.click(screen.getByRole("button", { name: "核对版" }));
    expect(screen.getByLabelText("报告正文")).toHaveValue("人工修改后的事实版");
  });

  it("shows source mapping, unconfirmed warnings and saves a new version", () => {
    renderEditor();

    expect(screen.getByText("case-1-item-1")).toBeInTheDocument();
    expect(screen.getByText("本期还有 1 条记录尚未结束对话")).toBeInTheDocument();
    expect(screen.getByText(/verificationStatus 待补充/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "保存草稿" }));
    expect(screen.getByRole("status")).toHaveTextContent("草稿已保存为版本 2");
  });

  it("confirms the final report but reminds the user to send it manually", () => {
    renderEditor();

    fireEvent.click(screen.getByRole("button", { name: "确认最终稿" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "发送仍由你决定",
    );
  });

  it("keeps the content visible and offers manual copy when clipboard fails", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    renderEditor();

    fireEvent.click(screen.getByRole("button", { name: "复制纯文本" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "复制失败，正文仍保留在编辑区",
      ),
    );
    expect(screen.getByLabelText("报告正文")).toHaveValue(
      "汇报版正文：围绕首页首版完成需求核对。",
    );
  });
});
