# 阶段 1：模型中心与 Supabase 配置

岚迹不要求模型服务与 Supabase 同时存在。没有配置时，应用仍可以在浏览器本地保存原文，但不会使用演示或模拟数据代替真实 AI 整理。

## 1. 在设置页接入模型

打开 `/settings` 中的“AI 模型中心”：

1. 选择 Kimi、DeepSeek、通义千问、OpenAI 或 Google Gemini。
2. 粘贴对应供应商的 API Key。
3. 点击“验证并连接”。系统会使用内置官方地址验证密钥、读取账号实际可用模型，并发起一次最小真实调用。
4. 连接结果会直接显示在按钮下方；成功时明确显示“已连接”、测试模型与响应时间，失败时显示可操作的错误原因。
5. 从模型下拉框中选择希望用于工作记录整理的模型；已连接后也可点击“测试当前模型”单独复测。

Kimi 当前预置 `kimi-k3`、`kimi-k2.7-code`、`kimi-k2.7-code-highspeed`、`kimi-k2.6` 和 `kimi-k2.5`。连接后会以 `/v1/models` 对该 API Key 返回的实际权限刷新列表。Kimi K3 需要开放平台完成充值后才能解锁；模型出现在官方目录中不等于当前账号一定有调用权限。

工作记录整理属于短结构化任务。使用 `kimi-k2.6` 或 `kimi-k2.5` 时，服务端会关闭深度思考、使用 `max_completion_tokens` 并设置 60 秒上限；超时会明确提示，而不会把连接问题误报为已处理。

在 macOS 上，验证成功的密钥保存到 macOS 钥匙串服务 `top.lantian.lanji.ai-provider`。关闭浏览器、重新打开页面或重启 Mac 后，应用会自动恢复已保存的供应商和模型，不需要重新输入。设置页“已保存的连接”会明确展示恢复状态，但不会展示密钥本身。浏览器只在输入时短暂持有密钥，不会写入 `localStorage`、工作数据、导出文件或项目目录；接口也不会把密钥回显给页面。删除连接会同步删除钥匙串中的对应密钥。

内置地址包括 Moonshot、DeepSeek、阿里云百炼、OpenAI 和 Google Gemini 的官方 API 地址。原始记录会先在本地或 Supabase 保存；外部模型失败只会把该条记录标记为处理失败，不会删除原文。

## 2. 配置 Supabase

1. 创建 Supabase 项目。
2. 在 SQL Editor 依次执行 `supabase/migrations/202608200001_stage1.sql` 和 `supabase/migrations/202608220001_private_attachments.sql`。后者会创建私有附件桶，图片和文件只能由所属用户访问。
3. 在 Auth 中关闭公开注册，只创建或邀请自己的账号。
4. 在 Auth URL Configuration 中加入本地地址和正式站地址，例如 `http://localhost:3000`。
5. 在 `.env.local` 中填写项目公开配置：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://你的项目.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=你的公开发布密钥
```

`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 本身是浏览器可用的公开项目标识；真正的数据边界由 Supabase Auth 和迁移中的 RLS 策略共同控制。本项目不需要把 Supabase secret key 放进浏览器。

完成后重启开发服务，进入“设置 → 云端账户”，用已创建的邮箱接收登录链接。首次登录会创建该用户自己的空白岚迹数据快照；未登录时仍继续使用本地数据，两者不会自动混合。

## 3. 生产环境安全边界

- 当前设置页密钥保险库以 macOS 本地个人使用为目标；非 macOS 服务进程重启后需要重新连接。正式部署前应替换为托管密钥服务。
- 只监听回环地址的个人本地生产服务可以直接使用钥匙串中的模型密钥；非本机生产环境如果启用外部模型，必须同时配置 Supabase 登录，避免公开消耗 API 额度。
- 模型请求只发送用户主动点击整理的单条原始记录。
- API 错误只返回状态与安全错误文案，不打印密钥或完整工作正文。
- Supabase 表和私有附件桶只授予 `authenticated` 角色，并按 `auth.uid()` 分别限制查询、写入、更新和删除。

## 4. 验证

```bash
npm run lint
npm run typecheck
npm run test:run
npm run build
```

浏览器访问 `/api/status` 可以查看 `live/unconfigured` 和 `local/supabase` 状态。这些接口不会暴露任何密钥；`/api/ai/providers` 只返回供应商、连接状态和模型列表。
