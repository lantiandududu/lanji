import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsView } from "@/components/settings-view";
import { DemoProvider, emptyDemoState, type DemoState } from "@/domain/stage1-store";
import { demoFixtureState } from "../fixtures/demo-state";

function renderSettings(initialState: DemoState = emptyDemoState) {
  return render(
    <DemoProvider initialState={initialState}>
      <SettingsView />
    </DemoProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SettingsView", () => {
  it("shows the multi-provider model center and honest local fallback mode", () => {
    renderSettings();

    expect(screen.getByRole("heading", { name: "AI 模型中心" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Kimi/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /DeepSeek/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /通义千问/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /OpenAI/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Google Gemini/ })).toBeInTheDocument();
    expect(screen.getByText("尚未接入，原文可保存，AI 整理需先连接模型")).toBeInTheDocument();
    expect(screen.getByText(/本次打开期间真实调用 0 次/)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "使用模型" })).toBeEnabled();
    expect(screen.getByRole("option", { name: /Kimi K3/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Kimi K2.7 Code ·/ })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Kimi K2.7 Code 高速版/ })).toBeInTheDocument();
    expect(screen.getByText("当前使用浏览器本地持久化")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "JSON 导出" })).toBeEnabled();
  });

  it("switches provider presets without asking for a URL", () => {
    renderSettings();

    fireEvent.click(screen.getByRole("button", { name: /DeepSeek/ }));
    expect(screen.getByLabelText("DeepSeek API Key")).toBeInTheDocument();
    expect(screen.getByText("已内置 · api.deepseek.com")).toBeInTheDocument();
    expect(screen.queryByLabelText(/URL/i)).not.toBeInTheDocument();
  });

  it("shows connection failures beside the button instead of only at page top", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "Kimi：API Key 无效或没有模型权限。" }),
    }));
    renderSettings();

    fireEvent.change(screen.getByLabelText("Kimi API Key"), {
      target: { value: "invalid-test-key" },
    });
    fireEvent.click(screen.getByRole("button", { name: "验证并连接" }));

    await waitFor(() => {
      const feedback = document.querySelector(".connection-feedback.error");
      expect(feedback).toHaveTextContent("Kimi：API Key 无效或没有模型权限。");
    });
  });

  it("shows an explicit connected state after a successful real model test", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        models: ["kimi-k3", "kimi-k2.7-code", "kimi-k2.6"],
        selectedModel: "kimi-k2.6",
        message: "Kimi 已连接，kimi-k2.6 实际调用成功。",
        test: { success: true, model: "kimi-k2.6", latencyMs: 428 },
        credentialStore: "macOS 钥匙串",
      }),
    }));
    renderSettings();

    fireEvent.change(screen.getByLabelText("Kimi API Key"), {
      target: { value: "valid-test-api-key" },
    });
    fireEvent.click(screen.getByRole("button", { name: "验证并连接" }));

    await waitFor(() => {
      expect(document.querySelector(".connection-feedback.success")).toHaveTextContent(
        "Kimi 已连接，kimi-k2.6 实际调用成功。 响应 428ms。",
      );
    });
    expect(screen.getByText("API 已连接")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "测试当前模型" })).toBeEnabled();
    expect(screen.getByRole("heading", { name: "已保存的连接" })).toBeInTheDocument();
    expect(screen.getByLabelText("已保存的 AI 连接")).toHaveTextContent("Kimi");
    expect(screen.getByLabelText("已保存的 AI 连接")).toHaveTextContent("重启后自动恢复");
    expect(screen.getByLabelText("API Key 已安全保存")).toHaveTextContent("•••• •••• •••• ••••");
    expect(screen.getByText(/连接已保存到 macOS 钥匙串/)).toBeInTheDocument();
  });

  it("requires manual confirmation before enabling a candidate preference", () => {
    renderSettings(demoFixtureState);

    const candidateCard = screen
      .getByText("删除没有事实支撑的空泛总结")
      .closest("article");
    expect(candidateCard).not.toBeNull();
    expect(within(candidateCard as HTMLElement).getByText("候选")).toBeInTheDocument();

    fireEvent.click(
      within(candidateCard as HTMLElement).getByRole("button", { name: "启用偏好" }),
    );
    expect(within(candidateCard as HTMLElement).getByText("已启用")).toBeInTheDocument();
  });

  it("adds a named project in the local demo state", () => {
    renderSettings();

    fireEvent.change(screen.getByLabelText("新项目名称"), {
      target: { value: "新项目" },
    });
    fireEvent.click(screen.getByRole("button", { name: "添加项目" }));
    expect(screen.getByText("新项目")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("项目已添加并保存");
  });

  it("shows and updates the personal daily report signature", () => {
    renderSettings();

    expect(screen.getByLabelText("日报中文名")).toHaveValue("");
    expect(screen.getByLabelText("日报英文名")).toHaveValue("");
    fireEvent.change(screen.getByLabelText("日报中文名"), {
      target: { value: "测试用户" },
    });
    fireEvent.change(screen.getByLabelText("日报英文名"), {
      target: { value: "Example" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存日报设置" }));

    expect(screen.getByRole("status")).toHaveTextContent("日报设置已保存");
    expect(screen.getByLabelText("日报中文名")).toHaveValue("测试用户");
    expect(screen.getByLabelText("日报英文名")).toHaveValue("Example");
    expect(
      (screen.getByLabelText("日报模板") as HTMLTextAreaElement).value,
    ).toContain("{completed}");
  });
});
