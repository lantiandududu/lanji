import { z } from "zod";
import { aiProviderIdSchema } from "@/domain/ai-config";
import {
  getProviderDefinition,
  getPublicProviders,
  listProviderModels,
  ProviderRequestError,
  testProviderModel,
} from "@/server/ai-providers";
import {
  credentialStoreLabel,
  deleteProviderCredential,
  saveProviderCredential,
} from "@/server/provider-credentials";
import { isSameOriginRequest } from "@/server/request-origin";

export const dynamic = "force-dynamic";

const credentialSchema = z
  .object({
    providerId: aiProviderIdSchema,
    apiKey: z.string().trim().min(8).max(500),
    preferredModel: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

const deleteSchema = z.object({ providerId: aiProviderIdSchema }).strict();
const testSchema = z
  .object({
    providerId: aiProviderIdSchema,
    model: z.string().trim().min(1).max(160),
  })
  .strict();

export async function GET() {
  return Response.json(
    {
      providers: await getPublicProviders(),
      credentialStore: credentialStoreLabel(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PUT(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "不允许跨站保存 API Key。" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容不是有效 JSON。" }, { status: 400 });
  }
  const parsed = credentialSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "请选择供应商并输入有效的 API Key。" }, { status: 400 });
  }

  try {
    const models = await listProviderModels(parsed.data.providerId, parsed.data.apiKey);
    await saveProviderCredential(parsed.data.providerId, parsed.data.apiKey);
    const provider = getProviderDefinition(parsed.data.providerId);
    const selectedModel =
      parsed.data.preferredModel && models.includes(parsed.data.preferredModel)
        ? parsed.data.preferredModel
        : models.includes(provider.defaultModel)
          ? provider.defaultModel
          : models[0] ?? provider.defaultModel;

    let test:
      | { success: true; model: string; latencyMs: number }
      | { success: false; model: string; error: string };
    try {
      const result = await testProviderModel(
        parsed.data.providerId,
        selectedModel,
        parsed.data.apiKey,
      );
      test = { success: true, ...result };
    } catch (error) {
      test = {
        success: false,
        model: selectedModel,
        error: error instanceof ProviderRequestError
          ? error.message
          : "模型测试失败。",
      };
    }

    return Response.json({
      success: true,
      providerId: provider.id,
      providerName: provider.name,
      models,
      selectedModel,
      test,
      message: test.success
        ? `${provider.name} 已连接，${selectedModel} 实际调用成功。`
        : `${provider.name} API Key 已连接，但 ${selectedModel} 测试未通过。`,
      credentialStore: credentialStoreLabel(),
    });
  } catch (error) {
    const message = error instanceof ProviderRequestError
      ? error.message
      : "API Key 保存失败，请稍后重试。";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "不允许跨站测试模型。" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容不是有效 JSON。" }, { status: 400 });
  }
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "供应商或模型信息无效。" }, { status: 400 });
  }
  try {
    const result = await testProviderModel(parsed.data.providerId, parsed.data.model);
    return Response.json({
      success: true,
      ...result,
      message: `${getProviderDefinition(parsed.data.providerId).name} · ${result.model} 测试成功。`,
    });
  } catch (error) {
    const message = error instanceof ProviderRequestError
      ? error.message
      : "模型测试失败。";
    return Response.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!isSameOriginRequest(request)) {
    return Response.json({ error: "不允许跨站删除 API Key。" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求内容不是有效 JSON。" }, { status: 400 });
  }
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "供应商信息无效。" }, { status: 400 });
  }
  await deleteProviderCredential(parsed.data.providerId);
  return Response.json({ success: true });
}
