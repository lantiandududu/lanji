"use client";

import {
  Archive,
  Bot,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  Plus,
  Shield,
  SlidersHorizontal,
  Tags,
  Trash2,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { useDemo } from "@/domain/stage1-store";
import {
  DAILY_REPORT_TEMPLATE_FIELDS,
  DEFAULT_DAILY_REPORT_TEMPLATE,
  type ReportProfile,
} from "@/domain/report-profile";
import { PageHeader } from "./page-header";
import { StatusBadge } from "./status-badge";

const preferenceLabels = {
  candidate: "候选",
  enabled: "已启用",
  disabled: "已停用",
};

const kimiModelLabels: Record<string, string> = {
  "kimi-k3": "Kimi K3 · 旗舰通用模型",
  "kimi-k2.7-code": "Kimi K2.7 Code · 编程模型",
  "kimi-k2.7-code-highspeed": "Kimi K2.7 Code 高速版",
  "kimi-k2.6": "Kimi K2.6 · 通用模型",
  "kimi-k2.5": "Kimi K2.5 · 多模态模型",
};

function modelLabel(model: string): string {
  return kimiModelLabels[model] ? `${kimiModelLabels[model]} (${model})` : model;
}

function ReportProfileSettings({
  profile,
  onSave,
}: {
  profile: ReportProfile;
  onSave: (profile: ReportProfile) => void;
}) {
  const [chineseName, setChineseName] = useState(profile.chineseName);
  const [englishName, setEnglishName] = useState(profile.englishName);
  const [dailyTemplate, setDailyTemplate] = useState(profile.dailyTemplate);

  return (
    <section className="settings-card wide">
      <div className="settings-heading">
        <span><UserRound size={19} /></span>
        <div>
          <h2>日报格式与署名</h2>
          <p>模板功能可以进入代码仓库；你填写的姓名和自定义内容只保存在本机。</p>
        </div>
      </div>
      <div className="api-config-grid report-profile-fields">
        <label className="field-group">
          <span>中文名</span>
          <input
            aria-label="日报中文名"
            value={chineseName}
            onChange={(event) => setChineseName(event.target.value)}
            placeholder="输入中文名"
          />
        </label>
        <label className="field-group">
          <span>英文名</span>
          <input
            aria-label="日报英文名"
            value={englishName}
            onChange={(event) => setEnglishName(event.target.value)}
            placeholder="可选"
          />
        </label>
      </div>
      <label className="field-group report-template-field">
        <span>日报模板</span>
        <textarea
          aria-label="日报模板"
          value={dailyTemplate}
          onChange={(event) => setDailyTemplate(event.target.value)}
          rows={13}
          spellCheck={false}
        />
        <small className="field-hint">保留核心、完成事项和明日计划三个必要占位符；其余标题、顺序和标点都可以修改。</small>
      </label>
      <div className="template-token-list" aria-label="日报模板可用占位符">
        {DAILY_REPORT_TEMPLATE_FIELDS.map((field) => (
          <code key={field.token}>{field.token} · {field.label}</code>
        ))}
      </div>
      <div className="provider-actions">
        <p>姓名可以留空；保存后只写入当前设备的本地存储。</p>
        <div className="button-row">
          <button
            className="button secondary"
            type="button"
            onClick={() => setDailyTemplate(DEFAULT_DAILY_REPORT_TEMPLATE)}
          >
            恢复默认格式
          </button>
          <button
            className="button primary"
            type="button"
            onClick={() => onSave({ chineseName, englishName, dailyTemplate })}
          >
            保存日报设置
          </button>
        </div>
      </div>
    </section>
  );
}

export function SettingsView() {
  const {
    projects,
    preferences,
    notice,
    runtime,
    reportProfile,
    addProject,
    archiveProject,
    setPreferenceStatus,
    saveReportProfile,
    saveAiCredential,
    testAiConnection,
    deleteAiCredential,
    selectAiProvider,
    selectAiModel,
    requestMagicLink,
    signOut,
    exportJson,
  } = useDemo();
  const [projectName, setProjectName] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagName, setTagName] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiBusy, setApiBusy] = useState(false);
  const [apiFeedback, setApiFeedback] = useState<{
    tone: "info" | "success" | "warning" | "error";
    message: string;
  } | null>(null);

  const activeProvider = runtime.aiProviders.find(
    (provider) => provider.id === runtime.aiProviderId,
  ) ?? runtime.aiProviders[0];
  const configuredProviders = runtime.aiProviders.filter((provider) => provider.configured);

  function handleAddProject() {
    addProject(projectName);
    if (projectName.trim()) setProjectName("");
  }

  function handleAddTag() {
    const next = tagName.trim();
    if (next && !tags.includes(next)) {
      setTags((current) => [...current, next]);
      setTagName("");
    }
  }

  async function handleMagicLink() {
    setAuthBusy(true);
    await requestMagicLink(loginEmail);
    setAuthBusy(false);
  }

  async function handleConnectApi() {
    if (!activeProvider) return;
    setApiBusy(true);
    setApiFeedback({ tone: "info", message: "正在验证 API Key、读取模型并发起一次真实测试…" });
    const result = await saveAiCredential(activeProvider.id, apiKey);
    if (result.success) setApiKey("");
    setApiFeedback({
      tone: result.success
        ? result.testSucceeded === false ? "warning" : "success"
        : "error",
      message: result.latencyMs
        ? `${result.message} 响应 ${result.latencyMs}ms。`
        : result.message,
    });
    setApiBusy(false);
  }

  async function handleTestApi() {
    if (!activeProvider) return;
    setApiBusy(true);
    setApiFeedback({ tone: "info", message: `正在实际调用 ${runtime.aiModel}…` });
    const result = await testAiConnection(activeProvider.id, runtime.aiModel);
    setApiFeedback({
      tone: result.success ? "success" : "error",
      message: result.latencyMs
        ? `${result.message} 响应 ${result.latencyMs}ms。`
        : result.message,
    });
    setApiBusy(false);
  }

  async function handleDeleteApi() {
    if (!activeProvider) return;
    setApiBusy(true);
    await deleteAiCredential(activeProvider.id);
    setApiKey("");
    setApiBusy(false);
  }

  return (
    <div className="page-frame">
      <PageHeader
        eyebrow="个人设置"
        title="让规则保持透明"
        description="项目、标签、模板和写作偏好都由你控制。AI 提出的偏好只能作为候选，不会自动改变下一次报告。"
      />

      {notice ? (
        <div className={`notice ${notice.type}`} role="status" aria-live="polite">
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>{notice.message}</span>
        </div>
      ) : null}

      <div className="settings-grid">
        <ReportProfileSettings
          key={`${reportProfile.chineseName}:${reportProfile.englishName}:${reportProfile.dailyTemplate}`}
          profile={reportProfile}
          onSave={saveReportProfile}
        />

        <section className="settings-card wide">
          <div className="settings-heading">
            <span><FolderKanban size={19} /></span>
            <div>
              <h2>项目</h2>
              <p>项目被归档后，历史记录和来源映射仍然保留。</p>
            </div>
          </div>
          <div className="inline-form">
            <label>
              <span className="sr-only">新项目名称</span>
              <input
                aria-label="新项目名称"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
                placeholder="输入新项目名称"
              />
            </label>
            <button className="button primary" type="button" onClick={handleAddProject}>
              <Plus size={15} aria-hidden="true" />
              添加项目
            </button>
          </div>
          <div className="settings-list">
            {projects.length === 0 ? (
              <p className="muted-copy">还没有项目。如果你需要分类，可以自己创建第一个。</p>
            ) : projects.map((project) => (
              <article key={project.id}>
                <div>
                  <strong>{project.name}</strong>
                  <p>{project.description ?? "暂无项目说明"}</p>
                </div>
                <div className="badge-row">
                  <StatusBadge tone={project.status === "active" ? "success" : "neutral"}>
                    {project.status === "active" ? "进行中" : "已归档"}
                  </StatusBadge>
                  {project.status === "active" ? (
                    <button className="icon-button" type="button" aria-label={`归档 ${project.name}`} onClick={() => archiveProject(project.id)}>
                      <Archive size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-heading">
            <span><Tags size={19} /></span>
            <div>
              <h2>标签</h2>
              <p>用于历史筛选，不做自动绩效归因。</p>
            </div>
          </div>
          <div className="tag-cloud">
            {tags.length === 0 ? (
              <p className="muted-copy">还没有标签。</p>
            ) : tags.map((item) => <span key={item}>#{item}</span>)}
          </div>
          <div className="inline-form compact">
            <input aria-label="新标签名称" value={tagName} onChange={(event) => setTagName(event.target.value)} placeholder="新标签" />
            <button className="button secondary small" type="button" onClick={handleAddTag}>添加</button>
          </div>
        </section>

        <section className="settings-card wide">
          <div className="settings-heading">
            <span><SlidersHorizontal size={19} /></span>
            <div>
              <h2>写作偏好</h2>
              <p>候选偏好只有在你确认后才会启用，也可以随时停用。</p>
            </div>
          </div>
          <div className="preference-grid">
            {preferences.length === 0 ? (
              <p className="muted-copy">还没有写作偏好。系统不会预设你的表达方式。</p>
            ) : preferences.map((preference) => (
              <article className="preference-card" key={preference.id}>
                <div className="badge-row">
                  <StatusBadge tone={preference.status === "enabled" ? "success" : preference.status === "candidate" ? "warning" : "neutral"}>
                    {preferenceLabels[preference.status]}
                  </StatusBadge>
                  <span>{preference.source === "edit_diff" ? "来自修改差异" : "手动设置"}</span>
                </div>
                <p>{preference.content}</p>
                <div className="card-actions">
                  {preference.status !== "enabled" ? (
                    <button className="button primary small" type="button" onClick={() => setPreferenceStatus(preference.id, "enabled")}>启用偏好</button>
                  ) : (
                    <button className="button ghost small" type="button" onClick={() => setPreferenceStatus(preference.id, "disabled")}>停用偏好</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="settings-card wide model-center-card">
          <div className="settings-heading">
            <span><Bot size={19} /></span>
            <div>
              <h2>AI 模型中心</h2>
              <p>选择供应商、输入 API Key，再选择模型。官方接口地址已经内置，无需手动填写 URL。</p>
            </div>
          </div>

          <div className="provider-picker" aria-label="AI 供应商">
            {runtime.aiProviders.map((provider) => (
              <button
                key={provider.id}
                type="button"
                className={provider.id === runtime.aiProviderId ? "provider-option active" : "provider-option"}
                aria-pressed={provider.id === runtime.aiProviderId}
                onClick={() => {
                  selectAiProvider(provider.id);
                  setApiKey("");
                  setApiFeedback(null);
                }}
              >
                <span className="provider-monogram">{provider.name.slice(0, 1)}</span>
                <span>
                  <strong>{provider.name}</strong>
                  <small>
                    {provider.configured
                      ? "已连接"
                      : runtime.aiMode === "checking" && provider.id === runtime.aiProviderId
                        ? "正在恢复"
                        : "未连接"}
                  </small>
                </span>
                {provider.configured ? <CheckCircle2 size={16} aria-hidden="true" /> : null}
              </button>
            ))}
          </div>

          {activeProvider ? (
            <div className="provider-config-panel">
              <div className="provider-summary">
                <div>
                  <div className="badge-row">
                    <StatusBadge tone={activeProvider.configured ? "success" : "accent"}>
                      {activeProvider.configured
                        ? "API 已连接"
                        : runtime.aiMode === "checking"
                          ? "正在恢复连接"
                          : "等待接入"}
                    </StatusBadge>
                    <span className="endpoint-label">已内置 · {activeProvider.endpointHost}</span>
                  </div>
                  <h3>{activeProvider.name}</h3>
                  <p>{activeProvider.description}</p>
                </div>
                <a className="button ghost small" href={activeProvider.docsUrl} target="_blank" rel="noreferrer">
                  官方文档 <ExternalLink size={13} aria-hidden="true" />
                </a>
              </div>

              <div className="api-config-grid">
                <label className="field-group api-key-field">
                  <span>API Key</span>
                  <div className="secret-input">
                    <KeyRound size={16} aria-hidden="true" />
                    <input
                      aria-label={`${activeProvider.name} API Key`}
                      type={showApiKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(event) => setApiKey(event.target.value)}
                      placeholder={activeProvider.configured ? "输入新 Key 可替换现有配置" : "粘贴 API Key"}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button
                      className="secret-toggle"
                      type="button"
                      aria-label={showApiKey ? "隐藏 API Key" : "显示 API Key"}
                      onClick={() => setShowApiKey((current) => !current)}
                    >
                      {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </label>

                <label className="field-group">
                  <span>使用模型</span>
                  <select
                    aria-label="使用模型"
                    value={runtime.aiModel}
                    onChange={(event) => {
                      selectAiModel(event.target.value);
                      setApiFeedback(null);
                    }}
                  >
                    {activeProvider.models.map((model) => (
                      <option key={model} value={model}>{modelLabel(model)}</option>
                    ))}
                  </select>
                  <small className="field-hint">
                    {activeProvider.configured
                      ? `当前提供 ${activeProvider.models.length} 个可选模型；验证更新时会按账号权限刷新`
                      : "连接后会以你的账号实际返回结果刷新此列表"}
                  </small>
                </label>
              </div>

              <div className="provider-actions">
                <p>
                  保存时会先验证连接并读取可用模型。密钥随后进入{runtime.credentialStore}，页面不会回显或写入工作数据。
                </p>
                <div className="button-row">
                  {activeProvider.configured ? (
                    <>
                      <button className="button secondary" type="button" onClick={() => void handleTestApi()} disabled={apiBusy}>
                        {apiBusy ? "正在测试…" : "测试当前模型"}
                      </button>
                      <button className="button ghost danger-text" type="button" onClick={() => void handleDeleteApi()} disabled={apiBusy}>
                        <Trash2 size={14} aria-hidden="true" /> 删除密钥
                      </button>
                    </>
                  ) : null}
                  <button className="button primary" type="button" onClick={() => void handleConnectApi()} disabled={runtime.aiMode === "checking" || apiBusy || apiKey.trim().length < 8}>
                    {apiBusy ? "正在验证…" : activeProvider.configured ? "验证并更新" : "验证并连接"}
                  </button>
                </div>
              </div>

              {apiFeedback ? (
                <div className={`connection-feedback ${apiFeedback.tone}`} role="status" aria-live="polite">
                  {apiFeedback.tone === "success" ? <CheckCircle2 size={17} aria-hidden="true" /> : <KeyRound size={17} aria-hidden="true" />}
                  <span>{apiFeedback.message}</span>
                </div>
              ) : null}

              <div className="active-model-strip">
                <span>当前工作模型</span>
                <strong>
                  {activeProvider.configured
                    ? `${activeProvider.name} · ${runtime.aiModel}`
                    : runtime.aiMode === "checking"
                      ? "正在从系统钥匙串恢复上次连接…"
                      : "尚未接入，原文可保存，AI 整理需先连接模型"}
                </strong>
                <small>
                  {activeProvider.configured
                    ? `连接已保存到 ${runtime.credentialStore}，关闭浏览器或重启 Mac 后会自动恢复 · 本次打开期间真实调用 ${runtime.aiCallCount} 次`
                    : `本次打开期间真实调用 ${runtime.aiCallCount} 次`}
                </small>
              </div>
            </div>
          ) : null}

          <div className="saved-connections" aria-label="已保存的 AI 连接">
            <div className="saved-connections-heading">
              <div>
                <span className="saved-connections-icon"><KeyRound size={16} aria-hidden="true" /></span>
                <div>
                  <h3>已保存的连接</h3>
                  <p>API Key 由系统钥匙串保管，不会显示在页面或写入工作记录。</p>
                </div>
              </div>
              <StatusBadge tone={configuredProviders.length > 0 ? "success" : "neutral"}>
                {configuredProviders.length > 0
                  ? `${configuredProviders.length} 个已保存`
                  : runtime.aiMode === "checking"
                    ? "正在检查"
                    : "暂无连接"}
              </StatusBadge>
            </div>

            {configuredProviders.length > 0 ? (
              <div className="saved-connections-list">
                {configuredProviders.map((provider) => (
                  <article key={provider.id}>
                    <span className="provider-monogram">{provider.name.slice(0, 1)}</span>
                    <div>
                      <strong>{provider.name}</strong>
                      <small>已保存到 {runtime.credentialStore} · 重启后自动恢复</small>
                    </div>
                    <code className="masked-secret" aria-label="API Key 已安全保存">
                      •••• •••• •••• ••••
                    </code>
                    <StatusBadge tone="success">
                      {provider.id === runtime.aiProviderId ? "正在使用" : "已连接"}
                    </StatusBadge>
                  </article>
                ))}
              </div>
            ) : (
              <p className="saved-connections-empty">
                {runtime.aiMode === "checking"
                  ? "正在检查系统钥匙串中已保存的连接，无需重新输入。"
                  : "验证成功后，连接会留在这里；以后打开应用无需重复输入。"}
              </p>
            )}
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-heading">
            <span><Database size={19} /></span>
            <div>
              <h2>云端账户</h2>
              <p>公开注册关闭，只允许 Supabase 中预先创建的账号登录。</p>
            </div>
          </div>
          {runtime.supabaseConfigured ? (
            runtime.authenticated ? (
              <div className="model-status">
                <StatusBadge tone={runtime.syncStatus === "error" ? "danger" : "success"}>
                  {runtime.syncStatus === "saving"
                    ? "正在同步"
                    : runtime.syncStatus === "error"
                      ? "同步异常"
                      : "Supabase 已连接"}
                </StatusBadge>
                <strong>{runtime.userEmail ?? "已登录用户"}</strong>
                <button className="button secondary" type="button" onClick={() => void signOut()}>
                  退出云端账户
                </button>
              </div>
            ) : (
              <div className="inline-form stacked-mobile">
                <input
                  aria-label="登录邮箱"
                  type="email"
                  value={loginEmail}
                  onChange={(event) => setLoginEmail(event.target.value)}
                  placeholder="已在 Supabase 创建的邮箱"
                />
                <button className="button primary" type="button" onClick={() => void handleMagicLink()} disabled={authBusy}>
                  {authBusy ? "正在发送…" : "发送登录链接"}
                </button>
              </div>
            )
          ) : (
            <div className="model-status">
              <StatusBadge>尚未配置 Supabase</StatusBadge>
              <strong>当前使用浏览器本地持久化</strong>
              <p>刷新页面后记录仍会保留；配置 Supabase 后可切换为账号隔离的云同步。</p>
            </div>
          )}
        </section>

        <section className="settings-card">
          <div className="settings-heading">
            <span><Database size={19} /></span>
            <div>
              <h2>数据控制</h2>
              <p>{runtime.storageMode === "supabase" ? "当前数据由 Supabase Auth 与 RLS 隔离。" : "当前数据只保存在这个浏览器中。"}</p>
            </div>
          </div>
          <div className="future-actions">
            <button className="button secondary" type="button" onClick={exportJson}>JSON 导出</button>
            <StatusBadge tone="success">已可用</StatusBadge>
            <button className="button secondary" type="button" disabled>CSV 导出</button>
            <StatusBadge>后续阶段接入</StatusBadge>
            <button className="button ghost danger-text" type="button" disabled>删除全部数据</button>
            <StatusBadge>安全流程待接入</StatusBadge>
          </div>
        </section>

        <section className="settings-card wide security-card">
          <div className="settings-heading">
            <span><Shield size={19} /></span>
            <div>
              <h2>工作数据边界</h2>
              <p>不要输入密码、API Key、身份证件、客户隐私、未公开合同原件或受限制源代码。正式使用前，先确认所在公司的信息安全制度是否允许向外部模型发送工作内容。</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
