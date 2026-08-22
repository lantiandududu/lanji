import { extractionRequestSchema, materializeExtraction } from "@/domain/extraction";
import {
  extractWithProvider,
  getProviderDefinition,
  ProviderRequestError,
} from "@/server/ai-providers";
import { getProviderCredential } from "@/server/provider-credentials";
import { isLoopbackRequest } from "@/server/request-origin";
import { isSupabaseConfigured, verifySupabaseRequestUser } from "@/server/supabase-auth";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容不是有效 JSON。" }, { status: 400 });
  }

  const parsed = extractionRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "原始记录字段不完整。" }, { status: 400 });
  }

  if (parsed.data.rawEntry.rawText.length > 12_000) {
    return Response.json({ error: "单条原始记录不能超过 12000 个字符。" }, { status: 413 });
  }

  let rawEntry = parsed.data.rawEntry;
  const providerId = parsed.data.providerId ?? "moonshot";
  const provider = getProviderDefinition(providerId);
  const model = parsed.data.model ?? provider.defaultModel;
  const credential = await getProviderCredential(providerId);
  if (!credential) {
    return Response.json(
      { error: `尚未连接 ${provider.name}，请先在设置中填写 API Key 并验证。` },
      { status: 503 },
    );
  }

  if (isSupabaseConfigured()) {
    const user = await verifySupabaseRequestUser(request);
    if (!user) return Response.json({ error: `请先登录后再使用 ${provider.name} 整理。` }, { status: 401 });
    rawEntry = { ...rawEntry, userId: user.id };
  } else if (process.env.NODE_ENV === "production" && !isLoopbackRequest(request)) {
    return Response.json(
      { error: "非本机生产环境启用外部模型前必须先配置 Supabase 登录。" },
      { status: 503 },
    );
  }

  try {
    const attachmentContext = rawEntry.attachments.length > 0
      ? `\n\n[随原文保存的附件，仅依据名称与类型识别，不推断文件内容]\n${rawEntry.attachments
          .map((attachment) => `- ${attachment.kind === "image" ? "图片" : "文件"}：${attachment.name}（${attachment.mimeType}）`)
          .join("\n")}`
      : "";
    const draft = await extractWithProvider(
      providerId,
      model,
      `${rawEntry.rawText}${attachmentContext}`,
    );
    const result = materializeExtraction(rawEntry, draft);
    return Response.json({
      mode: "live",
      provider: providerId,
      model,
      ...result,
    });
  } catch (error) {
    const message =
      error instanceof ProviderRequestError
        ? error.message
        : `${provider.name} 整理失败，但原文已经保留。`;
    return Response.json({ error: message }, { status: 502 });
  }
}
