# 岚迹阶段 0 交互原型 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 构建可在桌面和手机浏览器完整演示“记录—确认—日报—周报—历史”的五页面低保真原型，并交付可验证的事实边界契约。

**Architecture:** Next.js App Router 提供五个真实路由，共享的客户端 DemoProvider 管理阶段 0 演示状态；纯 TypeScript 领域函数负责追问、日报、周报与事实校验，使它们不依赖 React，后续可直接接入服务端。Zod Schema、JSON Schema、固定演示数据和 10 组测试案例共同锁定数据边界。

**Tech Stack:** Next.js 16.3、React 19.2、TypeScript、Zod 4、Vitest 4、React Testing Library、原生 CSS

---

## 文件结构

```text
src/
  app/                    # 五个 App Router 页面、布局、错误页与全局样式
  components/             # 可复用壳层、状态、事项卡和报告编辑器
  data/                   # 演示状态、10 组测试案例与报告样例
  domain/                 # 类型、Zod Schema、纯领域规则和状态 Provider
docs/
  product/                # 阶段 0 产品契约、JSON Schema 和样例说明
tests/                    # 领域规则、Schema 与页面交互测试
```

### Task 1: 建立可测试的 Next.js 工程骨架

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `eslint.config.mjs`
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`
- Create: `src/app/layout.tsx`
- Create: `src/app/globals.css`

- [x] **Step 1: 写入依赖与脚本**

`package.json` 固定 `dev`、`build`、`lint`、`typecheck`、`test` 和 `test:run`，并安装 Next.js、React、Zod、Vitest、jsdom 与 Testing Library。

- [x] **Step 2: 安装依赖**

Run: `npm install`

Expected: `node_modules` 与 `package-lock.json` 创建成功，退出码为 0。

- [x] **Step 3: 建立根布局与测试环境**

根布局只负责元数据、中文语言、全局样式和后续 `DemoProvider` 插槽；Vitest 使用 `jsdom`、`@testing-library/jest-dom/vitest` 与 `@/*` 别名。

- [x] **Step 4: 验证工程基线**

Run: `npm run typecheck && npm run test:run`

Expected: TypeScript 退出码为 0；Vitest 正常启动并报告没有测试文件，不出现配置错误。

- [x] **Step 5: Commit**

```bash
git add package.json package-lock.json tsconfig.json next.config.ts eslint.config.mjs vitest.config.ts vitest.setup.ts src/app
git commit -m "chore: scaffold stage 0 prototype"
```

### Task 2: 用测试先锁定 Schema 与事实边界

**Files:**
- Create: `tests/domain/schemas.test.ts`
- Create: `tests/domain/reporting.test.ts`
- Create: `src/domain/types.ts`
- Create: `src/domain/schemas.ts`
- Create: `src/domain/reporting.ts`

- [x] **Step 1: 写 Schema 失败测试**

测试要求 `WorkItem` 保留 `rawEntryId`、`action`、`progressStatus` 和 `confirmationStatus`；缺失事实允许为 `null`；缺少来源或必填动作必须失败。

```ts
expect(() => workItemSchema.parse({ ...validItem, rawEntryId: undefined })).toThrow()
expect(workItemSchema.parse({ ...validItem, result: null }).result).toBeNull()
```

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/domain/schemas.test.ts`

Expected: FAIL，因为 `@/domain/schemas` 尚不存在。

- [x] **Step 3: 实现类型和 Zod Schema**

定义 `RawEntry`、`WorkItem`、`FollowupMessage`、`Report`、`ReportVersion`、`Project`、`WritingPreference` 以及对应枚举，字段名与产品规划一致。

- [x] **Step 4: 运行并确认 GREEN**

Run: `npm run test:run -- tests/domain/schemas.test.ts`

Expected: 所有 Schema 测试通过。

- [x] **Step 5: 写报告规则失败测试**

```ts
expect(createDailyReport(items).sourceItemIds).toEqual(['item-confirmed'])
expect(createWeeklyReport(reports).sourceReportIds).toEqual(['daily-confirmed'])
expect(shouldAskFollowup(item, 2)).toBe(false)
expect(findUnsupportedClaims('效率提升 30%', ['完成首页原型'])).toContain('30%')
```

- [x] **Step 6: 运行并确认 RED**

Run: `npm run test:run -- tests/domain/reporting.test.ts`

Expected: FAIL，因为报告规则尚未实现。

- [x] **Step 7: 实现最小领域规则**

实现 `createDailyReport`、`createWeeklyReport`、`shouldAskFollowup`、`findUnsupportedClaims` 和 `validateSourceIds`。日报过滤未确认事项，周报过滤未确认日报，追问轮次达到 2 时停止。

- [x] **Step 8: 运行并确认 GREEN**

Run: `npm run test:run -- tests/domain`

Expected: Schema 与报告规则全部通过。

- [x] **Step 9: Commit**

```bash
git add src/domain tests/domain
git commit -m "feat: define evidence-first reporting rules"
```

### Task 3: 建立 10 组真实风格案例与演示状态

**Files:**
- Create: `tests/data/test-cases.test.ts`
- Create: `src/data/test-cases.ts`
- Create: `src/data/demo-data.ts`
- Create: `src/data/report-examples.ts`

- [x] **Step 1: 写案例完整性失败测试**

测试要求恰好 10 组案例；每组都有输入、期望事项、允许事实、禁止表达和来源映射；所有期望事项通过 Zod Schema。

```ts
expect(testCases).toHaveLength(10)
expect(testCases.every((item) => item.forbiddenClaims.length > 0)).toBe(true)
```

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/data/test-cases.test.ts`

Expected: FAIL，因为案例文件尚不存在。

- [x] **Step 3: 实现案例与演示数据**

覆盖需求评审、原型修改、登录异常、跨天开发进展、未验证修复、阻塞项、协作沟通、数据核对、上线准备和多事项混合输入。禁止表达至少覆盖无来源百分比、虚构上线、虚构闭环和虚构业务影响。

- [x] **Step 4: 运行并确认 GREEN**

Run: `npm run test:run -- tests/data/test-cases.test.ts`

Expected: 10 组案例全部通过。

- [x] **Step 5: Commit**

```bash
git add src/data tests/data
git commit -m "test: add ten evidence-boundary scenarios"
```

### Task 4: 实现共享演示状态和应用壳层

**Files:**
- Create: `tests/components/app-shell.test.tsx`
- Create: `tests/domain/demo-store.test.tsx`
- Create: `src/domain/demo-store.tsx`
- Create: `src/components/app-shell.tsx`
- Create: `src/components/page-header.tsx`
- Create: `src/components/status-badge.tsx`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`

- [x] **Step 1: 写导航和状态失败测试**

验证五个导航入口存在；保存空输入被拒绝；保存有效输入先创建 `RawEntry` 再产生事项；确认和忽略动作只修改目标事项。

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/components/app-shell.test.tsx tests/domain/demo-store.test.tsx`

Expected: FAIL，因为壳层和 Provider 尚不存在。

- [x] **Step 3: 实现 Provider 与壳层**

`DemoProvider` 暴露 `saveRawEntry`、`processEntry`、`confirmItem`、`ignoreItem`、`skipFollowup`、`saveReportVersion` 和 `confirmReport`。`AppShell` 提供五个路由、阶段 0 标识和响应式导航。

- [x] **Step 4: 运行并确认 GREEN**

Run: `npm run test:run -- tests/components/app-shell.test.tsx tests/domain/demo-store.test.tsx`

Expected: 导航与状态测试全部通过。

- [x] **Step 5: Commit**

```bash
git add src/app src/components src/domain tests/components tests/domain
git commit -m "feat: add prototype shell and demo state"
```

### Task 5: 实现今日工作台与事项确认链路

**Files:**
- Create: `tests/components/workbench.test.tsx`
- Create: `src/components/workbench.tsx`
- Create: `src/components/work-item-card.tsx`
- Create: `src/app/page.tsx`

- [x] **Step 1: 写工作台失败测试**

验证预置输入可保存、保存反馈先于整理结果显示、事项可确认、追问可跳过、处理失败演示不会移除原文。

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/components/workbench.test.tsx`

Expected: FAIL，因为工作台组件尚不存在。

- [x] **Step 3: 实现工作台**

大输入区、状态摘要、原文时间线、事项卡和下一步入口均使用真实按钮与可见反馈。演示处理为确定性本地逻辑，不使用计时器伪装真实 AI。

- [x] **Step 4: 运行并确认 GREEN**

Run: `npm run test:run -- tests/components/workbench.test.tsx`

Expected: 工作台主链路与失败保护测试通过。

- [x] **Step 5: Commit**

```bash
git add src/app/page.tsx src/components/workbench.tsx src/components/work-item-card.tsx tests/components/workbench.test.tsx
git commit -m "feat: build evidence-first workbench"
```

### Task 6: 实现日报和周报编辑体验

**Files:**
- Create: `tests/components/report-editor.test.tsx`
- Create: `src/components/report-editor.tsx`
- Create: `src/components/source-list.tsx`
- Create: `src/app/daily/page.tsx`
- Create: `src/app/weekly/page.tsx`

- [x] **Step 1: 写编辑器失败测试**

验证事实版/汇报版切换、来源 ID 可见、文本编辑、草稿保存、最终确认、复制失败回退和未确认提醒。

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/components/report-editor.test.tsx`

Expected: FAIL，因为报告编辑器尚不存在。

- [x] **Step 3: 实现日报页**

桌面双栏、移动端单栏；来源事项只取已确认项；版本历史保留生成者、版本号和时间；无已确认事项显示阻断空状态。

- [x] **Step 4: 实现周报页**

按项目合并跨天进展，独立显示未确认记录数量；正文只使用已确认日报，未确认日报不进入来源列表。

- [x] **Step 5: 运行并确认 GREEN**

Run: `npm run test:run -- tests/components/report-editor.test.tsx tests/domain/reporting.test.ts`

Expected: 报告交互和来源边界测试全部通过。

- [x] **Step 6: Commit**

```bash
git add src/app/daily src/app/weekly src/components tests/components/report-editor.test.tsx
git commit -m "feat: add traceable daily and weekly reports"
```

### Task 7: 实现历史与设置页

**Files:**
- Create: `tests/components/history.test.tsx`
- Create: `tests/components/settings.test.tsx`
- Create: `src/components/history-view.tsx`
- Create: `src/components/settings-view.tsx`
- Create: `src/app/history/page.tsx`
- Create: `src/app/settings/page.tsx`

- [x] **Step 1: 写历史与设置失败测试**

验证关键词筛选、项目/标签/状态筛选、列表/日历切换、详情时间线、候选偏好启用和阶段 0 能力标识。

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/components/history.test.tsx tests/components/settings.test.tsx`

Expected: FAIL，因为两个页面组件尚不存在。

- [x] **Step 3: 实现历史页**

筛选器保留当前条件；无结果时允许一键清除；详情使用可关闭的面板；删除先二次确认并明确演示态可恢复。

- [x] **Step 4: 实现设置页**

项目、标签、写作偏好、模型状态和数据控制分区展示；所有未接入能力都标记实际阶段，不伪造调用量或导出结果。

- [x] **Step 5: 运行并确认 GREEN**

Run: `npm run test:run -- tests/components/history.test.tsx tests/components/settings.test.tsx`

Expected: 历史和设置交互测试通过。

- [x] **Step 6: Commit**

```bash
git add src/app/history src/app/settings src/components tests/components
git commit -m "feat: add history and transparent settings"
```

### Task 8: 补齐交付件并完成全量验证

**Files:**
- Create: `docs/product/work-item.schema.json`
- Create: `docs/product/report-examples.md`
- Create: `docs/product/test-scenarios.md`
- Create: `README.md`
- Create: `src/app/error.tsx`
- Create: `src/app/not-found.tsx`
- Create: `tests/domain/deliverables.test.ts`

- [x] **Step 1: 写交付件一致性失败测试**

在 `tests/domain/deliverables.test.ts` 中读取 JSON Schema，验证必填字段、枚举、来源 ID 和 `additionalProperties: false`；验证 README 列出阶段停止点与运行命令。

- [x] **Step 2: 运行并确认 RED**

Run: `npm run test:run -- tests/domain/deliverables.test.ts`

Expected: FAIL，因为交付文档尚不存在。

- [x] **Step 3: 创建 Schema、样例和 README**

报告样例同时给出原始输入、事实版、汇报版、周报、来源映射和禁止表达；测试场景按 10 组案例逐项列出期望与边界。

- [x] **Step 4: 运行并确认 GREEN**

Run: `npm run test:run -- tests/domain/deliverables.test.ts`

Expected: 交付件一致性测试通过。

- [x] **Step 5: 全量机械验证**

Run: `npm run lint && npm run typecheck && npm run test:run && npm run build`

Expected: 四条命令均以退出码 0 结束，无测试失败或构建错误。

- [x] **Step 6: 浏览器验收**

启动 `npm run dev`，在 1440×900 与 390×844 视口检查五个页面；走通保存、确认、日报切换、周报提醒、历史筛选和偏好启用；保存关键页面截图到 `artifacts/qa/`。

- [x] **Step 7: Commit**

```bash
git add README.md docs/product src/app tests/domain artifacts/qa
git commit -m "docs: complete stage 0 prototype handoff"
```
