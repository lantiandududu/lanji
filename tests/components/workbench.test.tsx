import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Workbench } from "@/components/workbench";
import { DemoProvider, emptyDemoState } from "@/domain/stage1-store";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

function renderWorkbench() {
  return render(
    <DemoProvider initialState={emptyDemoState}>
      <Workbench />
    </DemoProvider>,
  );
}

describe("Workbench", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("starts blank, preserves the first message, and responds as a conversation", async () => {
    renderWorkbench();

    expect(screen.getByRole("heading", { name: "从你的第一句开始" })).toBeInTheDocument();
    expect(screen.getByLabelText("今天的工作记录")).toHaveValue("");
    expect(screen.queryByText("候选工作事项")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("今天的工作记录"), {
      target: { value: "今天和研发对了首页需求，改了原型，还处理了登录异常。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "先保存原文" }));

    expect(await screen.findByText("今天和研发对了首页需求，改了原型，还处理了登录异常。")).toBeInTheDocument();
    expect(await screen.findByText(/我已经记下：与研发核对首页需求；调整首页原型；排查并处理登录异常/)).toBeInTheDocument();
    expect(screen.getByText("登录异常目前是否已经解决或验证？")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "确认事项" })).not.toBeInTheDocument();
  });

  it("accepts a conversational clarification and preserves it as another raw message", async () => {
    renderWorkbench();
    fireEvent.change(screen.getByLabelText("今天的工作记录"), {
      target: { value: "今天和研发对了首页需求，改了原型，还处理了登录异常。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "先保存原文" }));

    const answer = await screen.findByLabelText("回答：登录异常目前是否已经解决或验证？");
    fireEvent.change(answer, { target: { value: "已经修复，但还没有完成回归验证。" } });
    fireEvent.click(screen.getByRole("button", { name: "补充这条" }));

    expect(screen.getByText("已经修复，但还没有完成回归验证。")).toBeInTheDocument();
    expect(screen.getByText("这个问题已经补充，答案已保留在原始记录中。")).toBeInTheDocument();
    expect(screen.getByText("AI 待补充问题").closest("article")).toHaveTextContent("0AI 待补充问题");
  });

  it("finishes the conversation and opens the generated daily report", async () => {
    renderWorkbench();
    fireEvent.change(screen.getByLabelText("今天的工作记录"), {
      target: { value: "下午和后端联调日报接口，目前返回字段还有两个没对齐。" },
    });
    fireEvent.click(screen.getByRole("button", { name: "先保存原文" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /这就是今天全部工作，生成日报/ })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole("button", { name: /这就是今天全部工作，生成日报/ }));

    expect(push).toHaveBeenCalledWith("/daily");
  });

  it("does not invent a record when the first input is blank", () => {
    renderWorkbench();
    fireEvent.click(screen.getByRole("button", { name: "先保存原文" }));
    expect(screen.getByRole("status")).toHaveTextContent("先写下今天做过的事情");
    expect(screen.getByRole("heading", { name: "从你的第一句开始" })).toBeInTheDocument();
  });

  it("uploads an image with the original record and keeps it visible after saving", async () => {
    renderWorkbench();
    const screenshot = new File(["daily-report-image"], "同事日报截图.png", {
      type: "image/png",
      lastModified: 1,
    });

    fireEvent.change(screen.getByLabelText("上传图片或文件"), {
      target: { files: [screenshot] },
    });
    fireEvent.change(screen.getByLabelText("今天的工作记录"), {
      target: { value: "参考同事的日报格式整理今天的工作。" },
    });

    expect(screen.getByText("同事日报截图.png")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "保存原文与 1 个附件" }));

    expect(await screen.findByText("参考同事的日报格式整理今天的工作。")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText("今日图片与文件").closest("article")).toHaveTextContent("1今日图片与文件");
    });
    expect(screen.getByText("同事日报截图.png")).toBeInTheDocument();
  });

  it("shows an image pasted from clipboard items when clipboard files is empty", () => {
    renderWorkbench();
    const screenshot = new File(["clipboard-image"], "粘贴的日报截图.png", {
      type: "image/png",
      lastModified: 2,
    });

    fireEvent.paste(screen.getByLabelText("今天的工作记录"), {
      clipboardData: {
        files: [],
        items: [
          {
            kind: "file",
            type: "image/png",
            getAsFile: () => screenshot,
          },
        ],
        getData: () => "",
      },
    });

    expect(screen.getByText("粘贴的日报截图.png")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "附件粘贴状态" })).toHaveTextContent(
      "已加入 1 个待保存附件",
    );
    expect(screen.getByRole("button", { name: "保存原文与 1 个附件" })).toBeEnabled();
  });
});
