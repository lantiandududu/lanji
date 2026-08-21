import {
  formatHistoryPeriod,
  historicalSummaryRequestSchema,
} from "@/domain/history";
import {
  getProviderDefinition,
  ProviderRequestError,
  summarizeHistoryWithProvider,
} from "@/server/ai-providers";
import { getProviderCredential } from "@/server/provider-credentials";
import { isLoopbackRequest } from "@/server/request-origin";
import { isSupabaseConfigured, verifySupabaseRequestUser } from "@/server/supabase-auth";

function buildSourceText(
  data: typeof historicalSummaryRequestSchema._output,
): string {
  const projectNames = new Map(data.projects.map((project) => [project.id, project.name]));
  const rawLines = data.rawEntries.map(
    (entry) => `[原文 ${entry.id} | ${entry.entryDate}] ${entry.rawText}`,
  );
  const itemLines = data.workItems.map((item) => {
    const project = item.projectId ? projectNames.get(item.projectId) ?? "未命名项目" : "未归类";
    return [
      `[事项 ${item.id} | 项目:${project} | 状态:${item.progressStatus} | 确认:${item.confirmationStatus}]`,
      `标题:${item.title}`,
      `动作:${item.action}`,
      item.result ? `结果:${item.result}` : "结果:未记录",
      item.blockers ? `阻塞:${item.blockers}` : "",
      item.nextStep ? `下一步:${item.nextStep}` : "",
      item.evidence.length > 0 ? `证据:${item.evidence.join("；")}` : "",
    ].filter(Boolean).join(" ");
  });
  return [...rawLines, ...itemLines].join("\n");
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容不是有效 JSON。" }, { status: 400 });
  }

  const parsed = historicalSummaryRequestSchema.safeParse(body);
  if (!parsed.success || parsed.data.periodStart > parsed.data.periodEnd) {
    return Response.json({ error: "总结周期或来源字段不完整。" }, { status: 400 });
  }
  if (parsed.data.rawEntries.length === 0) {
    return Response.json({ error: "所选周期还没有工作对话。" }, { status: 400 });
  }

  const providerId = parsed.data.providerId ?? "moonshot";
  const provider = getProviderDefinition(providerId);
  const model = parsed.data.model ?? provider.defaultModel;
  const credential = await getProviderCredential(providerId);
  if (!credential) {
    return Response.json(
      { error: `尚未连接 ${provider.name}，将使用本地事实版。` },
      { status: 503 },
    );
  }

  if (isSupabaseConfigured()) {
    const user = await verifySupabaseRequestUser(request);
    if (!user) return Response.json({ error: `请先登录后再使用 ${provider.name} 总结。` }, { status: 401 });
  } else if (process.env.NODE_ENV === "production" && !isLoopbackRequest(request)) {
    return Response.json(
      { error: "非本机生产环境启用外部模型前必须先配置 Supabase 登录。" },
      { status: 503 },
    );
  }

  const sourceText = buildSourceText(parsed.data);
  if (sourceText.length > 240_000) {
    return Response.json(
      { error: "所选周期证据过多，本次先保留本地事实版；建议先生成月报再汇总年报。" },
      { status: 413 },
    );
  }

  try {
    const summary = await summarizeHistoryWithProvider(
      providerId,
      model,
      parsed.data.summaryType,
      formatHistoryPeriod(parsed.data.periodStart, parsed.data.periodEnd),
      sourceText,
    );
    return Response.json({ mode: "live", provider: providerId, model, summary });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof ProviderRequestError
          ? error.message
          : `${provider.name} 总结失败，已保留本地事实版。`,
      },
      { status: 502 },
    );
  }
}
