import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AiConnectionSummary } from "@/components/ai-connection-summary";

describe("AiConnectionSummary", () => {
  it("shows the connected provider, exact model and a masked credential", () => {
    render(
      <AiConnectionSummary
        mode="live"
        providerName="Kimi"
        model="kimi-k2.6"
        credentialStore="macOS 钥匙串"
      />,
    );

    const summary = screen.getByLabelText(/AI 已连接：Kimi，模型 kimi-k2.6/);
    expect(summary).toHaveTextContent("AI 已连接");
    expect(summary).toHaveTextContent("Kimi · kimi-k2.6");
    expect(summary).toHaveTextContent("•••• •••• •••• ••••");
    expect(summary).toHaveTextContent("安全保存在 macOS 钥匙串");
    expect(summary).not.toHaveTextContent(/sk-|key-/i);
  });

  it("distinguishes connection recovery from an unconfigured state", () => {
    const { rerender } = render(
      <AiConnectionSummary
        mode="checking"
        providerName="Kimi"
        model="kimi-k2.6"
        credentialStore="macOS 钥匙串"
      />,
    );
    expect(screen.getByLabelText("正在恢复 AI 连接")).toHaveTextContent("Kimi · kimi-k2.6");

    rerender(
      <AiConnectionSummary
        mode="unconfigured"
        providerName="Kimi"
        model="kimi-k2.6"
        credentialStore="macOS 钥匙串"
      />,
    );
    expect(screen.getByLabelText("AI 尚未连接")).toHaveTextContent("请前往设置接入模型");
  });
});
