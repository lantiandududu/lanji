"use client";

import {
  Archive,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  FileBarChart,
  List,
  Paperclip,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  buildConversationTimeline,
  formatHistoryPeriod,
  getHistoryBounds,
  getMonthPeriod,
  getYearPeriod,
  historicalSummaryTypeLabels,
  renderHistoricalSummary,
} from "@/domain/history";
import { localDateKey } from "@/domain/periods";
import { useDemo } from "@/domain/stage1-store";
import type { HistoricalSummaryType } from "@/domain/types";
import { AttachmentGallery } from "./attachment-gallery";
import { PageHeader } from "./page-header";
import { StatusBadge } from "./status-badge";

function formatDay(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(year, month - 1, day, 12));
}

function formatTime(timestamp: string) {
  return timestamp.slice(11, 16);
}

export function HistoryView() {
  const {
    rawEntries,
    workItems,
    followups,
    conversationMessages,
    historicalSummaries,
    projects,
    reports,
    reportVersions,
    runtime,
    notice,
    generateHistoricalSummary,
  } = useDemo();
  const latestDate = rawEntries.map((entry) => entry.entryDate).sort().at(-1) ?? localDateKey();
  const [section, setSection] = useState<"archive" | "summaries">("archive");
  const [view, setView] = useState<"list" | "calendar">("list");
  const [query, setQuery] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [tag, setTag] = useState("all");
  const [status, setStatus] = useState("all");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(latestDate.slice(0, 7));
  const [summaryType, setSummaryType] = useState<HistoricalSummaryType>("monthly");
  const [summaryMonth, setSummaryMonth] = useState(latestDate.slice(0, 7));
  const [summaryYear, setSummaryYear] = useState(Number(latestDate.slice(0, 4)));
  const [generating, setGenerating] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const timeline = useMemo(
    () => buildConversationTimeline(rawEntries, workItems, followups, conversationMessages),
    [conversationMessages, followups, rawEntries, workItems],
  );
  const archiveIndex = useMemo(() => {
    const entriesByDate = new Map<string, typeof rawEntries>();
    const entryDateById = new Map<string, string>();
    for (const entry of rawEntries) {
      entriesByDate.set(entry.entryDate, [...(entriesByDate.get(entry.entryDate) ?? []), entry]);
      entryDateById.set(entry.id, entry.entryDate);
    }
    const itemsByDate = new Map<string, typeof workItems>();
    for (const item of workItems) {
      const date = entryDateById.get(item.rawEntryId);
      if (date) itemsByDate.set(date, [...(itemsByDate.get(date) ?? []), item]);
    }
    const messagesByDate = new Map<string, typeof timeline>();
    for (const message of timeline) {
      messagesByDate.set(
        message.entryDate,
        [...(messagesByDate.get(message.entryDate) ?? []), message],
      );
    }
    return {
      entriesByDate,
      itemsByDate,
      messagesByDate,
      allDates: [...entriesByDate.keys()].sort((left, right) => right.localeCompare(left)),
      allTags: [...new Set(workItems.flatMap((item) => item.tags))],
    };
  }, [rawEntries, timeline, workItems]);
  const { allDates, allTags } = archiveIndex;
  const bounds = getHistoryBounds(rawEntries);
  const attachmentCount = rawEntries.reduce(
    (count, entry) => count + entry.attachments.length,
    0,
  );

  function entriesForDate(date: string) {
    return archiveIndex.entriesByDate.get(date) ?? [];
  }

  function itemsForDate(date: string) {
    return archiveIndex.itemsByDate.get(date) ?? [];
  }

  function messagesForDate(date: string) {
    return archiveIndex.messagesByDate.get(date) ?? [];
  }

  const filteredDates = useMemo(
    () => allDates.filter((date) => {
      const entries = archiveIndex.entriesByDate.get(date) ?? [];
      const items = archiveIndex.itemsByDate.get(date) ?? [];
      const searchable = [
        ...entries.map((entry) => entry.rawText),
        ...entries.flatMap((entry) => entry.attachments.map((attachment) => attachment.name)),
        ...items.flatMap((item) => [item.title, item.action, item.result ?? "", ...item.tags]),
        ...(archiveIndex.messagesByDate.get(date) ?? []).map((message) => message.content),
      ].join(" ").toLowerCase();
      const matchesQuery = searchable.includes(query.trim().toLowerCase());
      const matchesProject = projectId === "all" || items.some((item) => item.projectId === projectId);
      const matchesTag = tag === "all" || items.some((item) => item.tags.includes(tag));
      const matchesStatus = status === "all" ||
        (status === "confirmed" && items.some((item) => item.confirmationStatus === "confirmed")) ||
        (status === "pending" && items.some((item) => item.confirmationStatus === "pending"));
      return matchesQuery && matchesProject && matchesTag && matchesStatus;
    }),
    [allDates, archiveIndex, projectId, query, status, tag],
  );

  const selectedEntries = selectedDate ? entriesForDate(selectedDate) : [];
  const selectedItems = selectedDate ? itemsForDate(selectedDate) : [];
  const selectedMessages = selectedDate ? messagesForDate(selectedDate) : [];
  const selectedEntryById = new Map(selectedEntries.map((entry) => [entry.id, entry]));
  const selectedItemIds = new Set(selectedItems.map((item) => item.id));
  const selectedVersions = reportVersions.filter((version) =>
    version.sourceItemIds.some((id) => selectedItemIds.has(id)),
  );
  const selectedSummaries = historicalSummaries.filter((summary) =>
    summary.sourceItemIds.some((id) => selectedItemIds.has(id)) ||
    (selectedDate ? summary.sourceEntryIds.some((id) => selectedEntries.some((entry) => entry.id === id)) : false),
  );

  const [calendarYear, calendarMonthNumber] = calendarMonth.split("-").map(Number);
  const calendarOffset = (new Date(calendarYear, calendarMonthNumber - 1, 1).getDay() + 6) % 7;
  const calendarDays = new Date(calendarYear, calendarMonthNumber, 0).getDate();
  const calendarCells = Math.ceil((calendarOffset + calendarDays) / 7) * 7;

  function moveCalendar(amount: number) {
    const date = new Date(calendarYear, calendarMonthNumber - 1 + amount, 1);
    setCalendarMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
  }

  function clearFilters() {
    setQuery("");
    setProjectId("all");
    setTag("all");
    setStatus("all");
  }

  function summaryPeriod() {
    if (summaryType === "monthly") return getMonthPeriod(summaryMonth);
    if (summaryType === "yearly") return getYearPeriod(summaryYear);
    return bounds;
  }

  async function handleGenerateSummary() {
    const period = summaryPeriod();
    setGenerating(true);
    setCopyNotice(null);
    await generateHistoricalSummary(summaryType, period.start, period.end);
    setGenerating(false);
  }

  async function copySummary(summaryId: string) {
    const summary = historicalSummaries.find((item) => item.id === summaryId);
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(renderHistoricalSummary(summary));
      setCopyNotice("总结已复制为纯文本。");
    } catch {
      setCopyNotice("复制失败，请展开总结后手动选择文本。");
    }
  }

  const activePeriod = summaryPeriod();
  const activePeriodEntries = rawEntries.filter(
    (entry) => entry.entryDate >= activePeriod.start && entry.entryDate <= activePeriod.end,
  );

  return (
    <div className="page-frame history-page">
      <PageHeader
        eyebrow="长期工作记忆"
        title="让每天做过的事，日后都有据可查"
        description="完整保留每天与 AI 的工作对话、图片与文件、结构化事实和报告版本；月报、年报、功绩与工作总结都从这些证据生成。"
        actions={
          <div className="history-preservation-state">
            <ShieldCheck size={16} aria-hidden="true" />
            <div>
              <strong>原始对话持续保存</strong>
              <span>{runtime.storageMode === "supabase" ? "云端同步快照" : "本机持久化快照"}</span>
            </div>
          </div>
        }
      />

      <section className="history-overview" aria-label="历史保存概览">
        <article><strong>{allDates.length}</strong><span>有记录的工作日</span></article>
        <article><strong>{rawEntries.length}</strong><span>原始对话记录</span></article>
        <article><strong>{attachmentCount}</strong><span>图片与文件证据</span></article>
        <article><strong>{workItems.length}</strong><span>可追溯工作事项</span></article>
        <article><strong>{historicalSummaries.length}</strong><span>长期总结版本</span></article>
      </section>

      <div className="history-section-tabs" role="tablist" aria-label="历史区域">
        <button type="button" role="tab" aria-selected={section === "archive"} className={section === "archive" ? "active" : ""} onClick={() => setSection("archive")}>
          <Archive size={16} aria-hidden="true" />每日档案
        </button>
        <button type="button" role="tab" aria-selected={section === "summaries"} className={section === "summaries" ? "active" : ""} onClick={() => setSection("summaries")}>
          <FileBarChart size={16} aria-hidden="true" />总结中心
        </button>
      </div>

      {section === "archive" ? (
        <>
          <div className="history-archive-toolbar">
            <section className="filter-bar" aria-label="历史筛选">
              <label className="search-field">
                <Search size={16} aria-hidden="true" />
                <span className="sr-only">搜索历史</span>
                <input aria-label="搜索历史" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索对话、AI 摘要、结果或标签" />
              </label>
              <select aria-label="按项目筛选" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                <option value="all">全部项目</option>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
              <select aria-label="按标签筛选" value={tag} onChange={(event) => setTag(event.target.value)}>
                <option value="all">全部标签</option>
                {allTags.map((item) => <option key={item} value={item}>#{item}</option>)}
              </select>
              <select aria-label="按状态筛选" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="all">全部状态</option>
                <option value="confirmed">已纳入日报</option>
                <option value="pending">仍待确认</option>
              </select>
            </section>
            <div className="view-toggle" aria-label="历史视图">
              <button className={view === "list" ? "active" : ""} type="button" onClick={() => setView("list")}><List size={15} aria-hidden="true" />列表视图</button>
              <button className={view === "calendar" ? "active" : ""} type="button" onClick={() => setView("calendar")}><CalendarDays size={15} aria-hidden="true" />日历视图</button>
            </div>
          </div>

          {view === "calendar" ? (
            <section className="history-calendar" aria-label={`${calendarYear}年${calendarMonthNumber}月历史日历`}>
              <div className="calendar-head">
                <button className="icon-button" type="button" aria-label="上个月" onClick={() => moveCalendar(-1)}><ChevronLeft size={16} aria-hidden="true" /></button>
                <div><p className="section-kicker">工作记忆月历</p><h2>{calendarYear}年{calendarMonthNumber}月</h2></div>
                <button className="icon-button" type="button" aria-label="下个月" onClick={() => moveCalendar(1)}><ChevronRight size={16} aria-hidden="true" /></button>
              </div>
              <div className="weekday-row" aria-hidden="true">{["一", "二", "三", "四", "五", "六", "日"].map((day) => <span key={day}>{day}</span>)}</div>
              <div className="calendar-grid">
                {Array.from({ length: calendarCells }, (_, index) => {
                  const day = index - calendarOffset + 1;
                  const dateKey = day > 0 && day <= calendarDays ? `${calendarMonth}-${String(day).padStart(2, "0")}` : null;
                  const hasEntry = dateKey ? filteredDates.includes(dateKey) : false;
                  const messageCount = dateKey ? messagesForDate(dateKey).length : 0;
                  return (
                    <button key={index} className={hasEntry ? "has-entry" : ""} type="button" disabled={!hasEntry} onClick={() => dateKey && setSelectedDate(dateKey)}>
                      {dateKey ? <span>{day}</span> : null}
                      {hasEntry ? <small>{messageCount} 条对话</small> : null}
                      {hasEntry ? <i aria-label={`${day}日有记录`} /> : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ) : filteredDates.length > 0 ? (
            <section className="history-list" aria-label="历史记录列表">
              {filteredDates.map((date) => {
                const entries = entriesForDate(date);
                const items = itemsForDate(date);
                const messages = messagesForDate(date);
                const dayAttachmentCount = entries.reduce(
                  (count, entry) => count + entry.attachments.length,
                  0,
                );
                const confirmed = items.filter((item) => item.confirmationStatus === "confirmed").length;
                const dayTags = [...new Set(items.flatMap((item) => item.tags))];
                return (
                  <article className="history-card" key={date}>
                    <div className="history-date"><strong>{date.slice(-2)}</strong><span>{Number(date.slice(5, 7))}月</span></div>
                    <div className="history-body">
                      <div className="badge-row">
                        <StatusBadge tone={entries.some((entry) => entry.processingStatus === "processing_failed") ? "danger" : "accent"}>{entries.length} 段原文</StatusBadge>
                        <StatusBadge tone="success">{messages.length} 条完整对话</StatusBadge>
                        {dayAttachmentCount > 0 ? <StatusBadge><Paperclip size={12} aria-hidden="true" />{dayAttachmentCount} 个附件</StatusBadge> : null}
                        <StatusBadge>{confirmed} 条已纳入日报</StatusBadge>
                      </div>
                      <h3>{formatDay(date)}</h3>
                      <p>{entries.map((entry) => entry.rawText).join(" ")}</p>
                      {items.length > 0 ? <small className="history-item-index">AI 事项：{items.map((item) => item.title).join("、")}</small> : null}
                      <div className="history-tags">{dayTags.map((item) => <span key={item}>#{item}</span>)}</div>
                    </div>
                    <div className="history-actions">
                      <button className="button ghost small" type="button" aria-label={`查看 ${date} 详情`} onClick={() => setSelectedDate(date)}>查看完整对话<ChevronRight size={15} aria-hidden="true" /></button>
                    </div>
                  </article>
                );
              })}
            </section>
          ) : (
            <section className="empty-state history-empty"><Search size={26} aria-hidden="true" /><h3>没有符合条件的记录</h3><p>你的历史没有被删除，只是当前筛选条件没有结果。</p><button className="button secondary" type="button" onClick={clearFilters}>清除筛选</button></section>
          )}
        </>
      ) : (
        <section className="summary-center" aria-label="长期总结中心">
          <div className="summary-generator">
            <div className="summary-generator-heading">
              <div><p className="section-kicker">按证据生成</p><h2>把日常记录沉淀成长期价值</h2><p>AI 读取所选周期的原始对话与结构化事项；若模型不可用，仍会保存不扩写事实的本地版。</p></div>
              <Sparkles size={28} aria-hidden="true" />
            </div>

            <div className="summary-type-grid" role="radiogroup" aria-label="总结类型">
              {(Object.keys(historicalSummaryTypeLabels) as HistoricalSummaryType[]).map((type) => (
                <button key={type} type="button" role="radio" aria-checked={summaryType === type} className={summaryType === type ? "active" : ""} onClick={() => setSummaryType(type)}>
                  <strong>{historicalSummaryTypeLabels[type]}</strong>
                  <span>{type === "monthly" ? "按月复盘" : type === "yearly" ? "年度脉络" : type === "achievements" ? "有证据的成果" : "工作全景"}</span>
                </button>
              ))}
            </div>

            <div className="summary-period-row">
              {summaryType === "monthly" ? (
                <label>总结月份<input aria-label="总结月份" type="month" value={summaryMonth} onChange={(event) => setSummaryMonth(event.target.value)} /></label>
              ) : summaryType === "yearly" ? (
                <label>总结年份<input aria-label="总结年份" type="number" min="2000" max="2100" value={summaryYear} onChange={(event) => setSummaryYear(Number(event.target.value))} /></label>
              ) : (
                <div><span>总结范围</span><strong>{formatHistoryPeriod(bounds.start, bounds.end)}</strong></div>
              )}
              <div><span>本次来源</span><strong>{activePeriodEntries.length} 段原始对话</strong></div>
              <button className="button primary" type="button" disabled={generating || activePeriodEntries.length === 0} onClick={() => void handleGenerateSummary()}>
                <Sparkles size={16} aria-hidden="true" />{generating ? "正在读取历史…" : `生成${historicalSummaryTypeLabels[summaryType]}`}
              </button>
            </div>
            {notice ? <div className={`notice ${notice.type}`} role="status"><CheckCircle2 size={16} aria-hidden="true" />{notice.message}</div> : null}
          </div>

          <div className="summary-library-heading">
            <div><p className="section-kicker">总结档案</p><h2>每次生成都保留为独立版本</h2></div>
            <span>{copyNotice ?? `${historicalSummaries.length} 个版本`}</span>
          </div>

          {historicalSummaries.length > 0 ? (
            <div className="summary-library">
              {historicalSummaries.map((summary) => (
                <article className="summary-card" key={summary.id}>
                  <header>
                    <div>
                      <StatusBadge tone={summary.generatedBy === "ai" ? "accent" : "neutral"}>{summary.generatedBy === "ai" ? `${summary.providerId ?? "AI"} · ${summary.model ?? "模型"}` : "本地事实版"}</StatusBadge>
                      <h3>{summary.title}</h3><time>{summary.createdAt.slice(0, 16).replace("T", " ")}</time>
                    </div>
                    <button className="button ghost small" type="button" onClick={() => void copySummary(summary.id)}><Clipboard size={14} aria-hidden="true" />复制</button>
                  </header>
                  <p className="summary-overview">{summary.overview}</p>
                  {summary.highlights.length > 0 ? <div className="summary-highlights"><strong>重点成果</strong><ul>{summary.highlights.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
                  <div className="summary-sections">{summary.sections.map((item) => <section key={item.heading}><h4>{item.heading}</h4><p>{item.content}</p></section>)}</div>
                  <footer><span>{summary.sourceEntryIds.length} 段原文</span><span>{summary.sourceMessageIds.length} 条对话消息</span><span>{summary.sourceItemIds.length} 条工作事项</span><span>来源映射已保存</span></footer>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-state summary-empty"><FileBarChart size={28} aria-hidden="true" /><h3>还没有长期总结</h3><p>选择一种总结和周期，岚迹会从每天保存的对话开始整理。</p></div>
          )}
        </section>
      )}

      {selectedDate ? (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setSelectedDate(null)}>
          <aside className="detail-drawer history-detail-drawer" role="dialog" aria-modal="true" aria-label="记录详情" onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div><p className="section-kicker">{selectedDate}</p><h2>工作证据时间线</h2><span>{formatDay(selectedDate)}</span></div>
              <button className="icon-button" type="button" aria-label="关闭详情" onClick={() => setSelectedDate(null)}><X size={18} aria-hidden="true" /></button>
            </header>

            <section>
              <span className="timeline-step">01</span>
              <div>
                <h3>原始输入</h3><p className="muted-copy">当天与 AI 的完整工作对话，按发生顺序永久回放。</p>
                <div className="history-conversation-log">
                  {selectedMessages.map((message) => (
                    <article className={`history-message ${message.role}`} key={message.id}>
                      <span>{message.role === "user" ? <UserRound size={14} /> : message.role === "assistant" ? <Bot size={14} /> : <ShieldCheck size={14} />}</span>
                      <div>
                        <strong>{message.role === "user" ? "你" : message.role === "assistant" ? "AI" : "系统记录"}</strong>
                        <p>{message.content}</p>
                        {message.role === "user" && message.messageType === "raw_input" && message.rawEntryId ? (
                          <AttachmentGallery
                            attachments={selectedEntryById.get(message.rawEntryId)?.attachments ?? []}
                            compact
                          />
                        ) : null}
                        <time>{formatTime(message.createdAt)} · {message.messageType}</time>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
            <section>
              <span className="timeline-step">02</span>
              <div>
                <h3>AI 整理摘要</h3>
                {selectedItems.length > 0 ? selectedItems.map((item) => (
                  <article className="drawer-item" key={item.id}>
                    <div className="badge-row"><StatusBadge tone={item.confirmationStatus === "confirmed" ? "success" : "neutral"}>{item.confirmationStatus === "confirmed" ? "已确认" : "候选事实"}</StatusBadge></div>
                    <strong>{item.title}</strong><p>{item.action}</p>{item.result ? <p>结果：{item.result}</p> : null}<code>来源 ID · {item.rawEntryId}</code>
                  </article>
                )) : <p className="muted-copy">当天原文已经保存，但尚未形成结构化事项。</p>}
              </div>
            </section>
            <section>
              <span className="timeline-step">03</span>
              <div>
                <h3>版本时间线</h3>
                {selectedVersions.map((version) => {
                  const report = reports.find((item) => item.id === version.reportId);
                  return <article className="drawer-item" key={version.id}><strong>报告版本 {version.versionNumber} · {version.generatedBy === "ai" ? "AI 草稿" : "人工修改"}</strong><p>{report?.status === "confirmed" ? "最终版本已确认" : "当前仍为草稿"}</p></article>;
                })}
                {selectedSummaries.map((summary) => <article className="drawer-item" key={summary.id}><strong>{summary.title}</strong><p>{historicalSummaryTypeLabels[summary.summaryType]}已引用这一天的工作证据。</p></article>)}
                {selectedVersions.length === 0 && selectedSummaries.length === 0 ? <p className="muted-copy">尚未生成关联报告版本。</p> : null}
              </div>
            </section>
            <footer className="history-integrity-note"><ShieldCheck size={16} aria-hidden="true" /><span>原始对话、图片与文件、AI 整理和报告版本分别保存；生成新总结不会覆盖旧证据。</span></footer>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
