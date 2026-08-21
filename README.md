# 岚迹

岚迹是一套“个人工作证据账本 + AI 提炼器”。它先保存用户原文，再通过对话补齐影响准确性的事实；用户说完当天工作后，AI 一次性生成日报，周报只使用用户最终确认的日报。历史模块会继续保存每天完整的工作对话、AI 整理、追问补充和报告版本，并可从这些证据生成月报、年报、功绩总结与工作总结。

当前版本已进入阶段 1：首次打开是完全空白的个人账本，默认在浏览器本地持久化。可在设置页接入 Kimi、DeepSeek、通义千问、OpenAI 或 Gemini，并可选启用 Supabase Auth/RLS 云同步。未接入模型时仍可保存原文，但不会生成模拟的 AI 回复。

## 本地运行

需要 Node.js 20.9 或更高版本。本项目创建时使用 Node.js 24。

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:3000`。

### 安装为 macOS 本地常驻服务

确认没有其他程序占用 3000 端口，然后执行：

```bash
npm run local:install
```

安装程序会先完成生产构建，再注册 `top.lantian.lanji.local` LaunchAgent。此后岚迹会在登录 macOS 后自动启动，并且只监听本机 `127.0.0.1:3000`，不会对局域网开放。

更新代码后重新执行 `npm install && npm run local:install` 即可重建并重启服务。运行日志位于 `~/Library/Logs/lanji/`。

### 安装为 Mac App

先安装上面的本地常驻服务，再执行：

```bash
npm run mac:install
```

脚本会构建并打开 `~/Applications/岚迹.app`。Mac App 使用系统 WebKit 打开 `127.0.0.1` 上的本机常驻服务，Dock 中再次点击会恢复工作台窗口；API Key 仍保存在 macOS 钥匙串中。工作台会显示当前供应商、模型、连接状态和脱敏后的 Key，真实 Key 不会回传给页面。应用图标使用与“岚天记”同系的纸张底色、宋体字形和红色印记，中心字为“迹”。

这是面向个人本机使用的签名构建，未做 Apple 公证，不用于对外分发。Mac App 和浏览器的本地工作记录使用各自的网页存储空间；若需要两端共享记录，请在设置中配置 Supabase 云同步。

## 验证命令

```bash
npm run lint
npm run typecheck
npm run test:run
npm run build
```

## 五个核心页面

- `/`：今日工作台，像对话一样记录工作；按钮会先保存原文，AI 只追问必要事实，最后一键生成日报。
- `/daily`：日报事实版/汇报版、来源映射、编辑与版本保存。
- `/weekly`：只读取确认日报、显示遗漏提醒和跨天进展链。
- `/history`：每日档案与总结中心。支持动态月历、完整工作对话回放、关键词/项目/标签/状态筛选、证据时间线，以及月报/年报/功绩总结/工作总结的生成和版本留存。
- `/settings`：项目、标签、候选偏好、多供应商模型中心与数据控制边界。

## 产品与数据契约

- [阶段 0 设计](docs/superpowers/specs/2026-08-20-stage-0-prototype-design.md)
- [实施计划](docs/superpowers/plans/2026-08-20-stage-0-prototype.md)
- [工作事项 JSON Schema](docs/product/work-item.schema.json)
- [日报与周报样例](docs/product/report-examples.md)
- [10 组事实边界场景](docs/product/test-scenarios.md)
- [阶段 1：模型中心与 Supabase 配置](docs/setup-stage1.md)

## 代码结构

- `src/app`：Next.js App Router 页面与全局视觉样式。
- `src/components`：工作台、报告、历史、设置等可复用交互组件。
- `src/domain`：类型、Zod Schema、事实提取、持久化和客户端状态。
- `src/data`：仅用于自动化测试的固定案例与报告样例，不会成为运行时用户数据。
- `tests`：领域规则、交付契约和页面交互测试。

## 阶段 1 运行模式

- 未在设置页接入供应商：原文仍会本地保存，AI 对话会明确提示先连接模型，不会伪造回复或工作事实。
- 没有 Supabase 配置：使用浏览器 `localStorage` 持久化。
- 在“设置 → AI 模型中心”输入 API Key：系统验证连接、自动读取可用模型、发起一次最小真实调用，并在 macOS 钥匙串中保存密钥；以后关闭浏览器或重启 Mac 都会自动恢复。
- 工作台会明确显示“AI 已连接”、当前供应商与模型，并用黑点显示已安全保存的 API Key；这些黑点不包含、也不泄露真实密钥。
- Kimi 预置 K3、K2.7 Code、高速版、K2.6 与 K2.5；最终可选项以当前 API Key 的 `/v1/models` 返回结果为准。
- 使用 Kimi K2.6/K2.5 整理工作事实时会关闭深度思考并使用 `max_completion_tokens`，避免短结构化任务被长思考拖入超时。
- 工作台只把用户主动保存的单条记录发送给当前选择的供应商；官方 URL 由服务端供应商注册表统一管理。
- 用户结束当天对话后，全部已保存事实会进入对应日期的日报；确认的日报才会进入对应周报。
- 每次保存工作原文时，会同步追加一条不可被 AI 改写的对话证据；AI 的整理摘要、追问、用户补充和结束当天对话的动作分别留档。
- 长期总结直接读取所选周期的原始对话和结构化事项。模型可用时生成 AI 叙述版；模型不可用或证据过多时自动保存本地事实版，不会阻断归档。
- 每份长期总结都保留生成时间、供应商/模型、原始记录 ID、对话消息 ID 和工作事项 ID；重新生成会新增版本，不覆盖旧总结。
- 配置 Supabase：使用预创建账号的邮件链接登录，并用 RLS 隔离每位用户的数据快照。
- JSON 导出已可用；删除全部数据、自动发送、公开注册、支付、语音、提醒和团队功能仍未接入。

模型 API Key 不需要写入项目文件。Supabase 仍通过 `.env.local` 配置；不要把任何 API Key 发到聊天中或提交到 Git。
