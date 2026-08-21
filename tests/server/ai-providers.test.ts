import { afterEach, describe, expect, it, vi } from "vitest";
import {
  extractWithProvider,
  listProviderModels,
  ProviderRequestError,
  summarizeHistoryWithProvider,
  testProviderModel,
} from "@/server/ai-providers";

vi.mock("@/server/provider-credentials", () => ({
  getProviderCredential: vi.fn().mockResolvedValue("stored-test-api-key"),
}));

const extractionPayload = {
  choices: [
    {
      finish_reason: "stop",
      message: {
        content: JSON.stringify({
          items: [
            {
              title: "完成接口联调",
              workType: "开发",
              goal: null,
              action: "完成接口联调和自动化测试",
              progressStatus: "completed",
              result: "接口联调完成",
              collaborators: [],
              blockers: null,
              nextStep: "验证日报流程",
              tags: ["接口"],
              evidence: ["完成接口联调和自动化测试"],
              missingFields: ["goal"],
              confidence: 0.94,
            },
          ],
          questions: [],
        }),
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AI provider server adapter", () => {
  it("uses the account model list and includes current Kimi model ids", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        object: "list",
        data: [
          { id: "kimi-k3" },
          { id: "kimi-k2.7-code" },
          { id: "kimi-k2.7-code-highspeed" },
          { id: "kimi-k2.6" },
        ],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    ));

    await expect(listProviderModels("moonshot", "test-api-key")).resolves.toEqual([
      "kimi-k3",
      "kimi-k2.7-code",
      "kimi-k2.7-code-highspeed",
      "kimi-k2.6",
    ]);
  });

  it("performs a real chat-completion-shaped model test", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: "连接成功" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    ));

    const result = await testProviderModel("moonshot", "kimi-k3", "test-api-key");
    expect(result.model).toBe("kimi-k3");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("disables Kimi K2.6 thinking for fast structured extraction", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(extractionPayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      extractWithProvider("moonshot", "kimi-k2.6", "完成接口联调和自动化测试。"),
    ).resolves.toMatchObject({ items: [{ title: "完成接口联调" }] });

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "kimi-k2.6",
      max_completion_tokens: 4096,
      thinking: { type: "disabled" },
      response_format: { type: "json_object" },
    });
    expect(body).not.toHaveProperty("max_tokens");
  });

  it("keeps the OpenAI-compatible max_tokens option for other providers", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(extractionPayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await extractWithProvider("deepseek", "deepseek-chat", "完成接口联调。下一步验证。");

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body)) as Record<string, unknown>;
    expect(body).toMatchObject({ model: "deepseek-chat", max_tokens: 4096 });
    expect(body).not.toHaveProperty("max_completion_tokens");
    expect(body).not.toHaveProperty("thinking");
  });

  it("reports extraction timeouts separately from connection failures", async () => {
    const timeout = new Error("timed out");
    timeout.name = "TimeoutError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeout));

    await expect(
      extractWithProvider("moonshot", "kimi-k2.6", "完成接口联调。"),
    ).rejects.toEqual(
      expect.objectContaining<Partial<ProviderRequestError>>({
        message: "Kimi 整理超过 60 秒，请稍后重试或改用响应更快的模型。",
      }),
    );
  });

  it("turns authentication failures into a safe visible error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));

    await expect(
      testProviderModel("moonshot", "kimi-k2.6", "bad-test-key"),
    ).rejects.toEqual(
      expect.objectContaining<Partial<ProviderRequestError>>({
        message: "Kimi：API Key 无效或没有调用权限。",
      }),
    );
  });

  it("generates a structured history summary with factual guardrails", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        choices: [{
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              title: "2026年8月工作月报",
              overview: "基于已保存工作记录生成。",
              highlights: ["完成接口联调"],
              sections: [{ heading: "主要工作", content: "- 完成接口联调" }],
            }),
          },
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await summarizeHistoryWithProvider(
      "moonshot",
      "kimi-k2.6",
      "monthly",
      "2026年8月1日—2026年8月31日",
      "[原文 raw-1] 完成接口联调",
    );

    expect(result.title).toBe("2026年8月工作月报");
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body)) as {
      messages: Array<{ role: string; content: string }>;
      response_format: unknown;
    };
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0].content).toContain("禁止补造指标");
  });
});
