"use client";

import {
  CalendarDays,
  ChevronRight,
  List,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useDemo } from "@/domain/stage1-store";
import type { RawEntry } from "@/domain/types";
import { PageHeader } from "./page-header";
import { StatusBadge } from "./status-badge";

const processingLabels = {
  saved: "已保存",
  processing_failed: "处理失败",
  processed: "已处理",
};

export function HistoryView() {
  const { rawEntries, workItems, projects, reports, reportVersions } = useDemo();
  const [view, setView] = useState<"list" | "calendar">("list");
  const [query, setQuery] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [tag, setTag] = useState("all");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<RawEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RawEntry | null>(null);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);

  const allTags = [...new Set(workItems.flatMap((item) => item.tags))];
  const filteredEntries = useMemo(
    () =>
      rawEntries.filter((entry) => {
        if (deletedIds.includes(entry.id)) return false;
        const related = workItems.filter((item) => item.rawEntryId === entry.id);
        const searchable = [
          entry.rawText,
          ...related.flatMap((item) => [item.title, item.action, ...item.tags]),
        ]
          .join(" ")
          .toLowerCase();
        const matchesQuery = searchable.includes(query.trim().toLowerCase());
        const matchesProject =
          projectId === "all" || related.some((item) => item.projectId === projectId);
        const matchesTag =
          tag === "all" || related.some((item) => item.tags.includes(tag));
        const matchesStatus =
          status === "all" ||
          (status === "confirmed" &&
            related.some((item) => item.confirmationStatus === "confirmed")) ||
          (status === "pending" &&
            related.some((item) => item.confirmationStatus === "pending"));
        return matchesQuery && matchesProject && matchesTag && matchesStatus;
      }),
    [deletedIds, projectId, query, rawEntries, status, tag, workItems],
  );

  function clearFilters() {
    setQuery("");
    setProjectId("all");
    setTag("all");
    setStatus("all");
  }

  function relatedItems(entry: RawEntry) {
    return workItems.filter((item) => item.rawEntryId === entry.id);
  }

  const selectedItems = selected ? relatedItems(selected) : [];
  const selectedItemIds = new Set(selectedItems.map((item) => item.id));
  const selectedVersions = reportVersions.filter((version) =>
    version.sourceItemIds.some((id) => selectedItemIds.has(id)),
  );

  return (
    <div className="page-frame">
      <PageHeader
        eyebrow="工作历史"
        title="每条表达都有来处"
        description="按日期、项目、标签或关键词查找记录，并从最终稿一路回看人工修改、AI 草稿和原始输入。"
        actions={
          <div className="view-toggle" aria-label="历史视图">
            <button
              className={view === "list" ? "active" : ""}
              type="button"
              onClick={() => setView("list")}
            >
              <List size={15} aria-hidden="true" />
              列表视图
            </button>
            <button
              className={view === "calendar" ? "active" : ""}
              type="button"
              onClick={() => setView("calendar")}
            >
              <CalendarDays size={15} aria-hidden="true" />
              日历视图
            </button>
          </div>
        }
      />

      <section className="filter-bar" aria-label="历史筛选">
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">搜索历史</span>
          <input
            aria-label="搜索历史"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索原文、AI 摘要或标签"
          />
        </label>
        <select
          aria-label="按项目筛选"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
        >
          <option value="all">全部项目</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
        <select aria-label="按标签筛选" value={tag} onChange={(event) => setTag(event.target.value)}>
          <option value="all">全部标签</option>
          {allTags.map((item) => (
            <option key={item} value={item}>#{item}</option>
          ))}
        </select>
        <select
          aria-label="按状态筛选"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="all">全部状态</option>
          <option value="confirmed">已进入日报</option>
          <option value="pending">尚未生成日报</option>
        </select>
      </section>

      {view === "calendar" ? (
        <section className="history-calendar" aria-label="2026年8月历史日历">
          <div className="calendar-head">
            <div>
              <p className="section-kicker">月历</p>
              <h2>2026年8月</h2>
            </div>
            <span>{filteredEntries.length} 个记录日</span>
          </div>
          <div className="weekday-row" aria-hidden="true">
            {["一", "二", "三", "四", "五", "六", "日"].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="calendar-grid">
            {Array.from({ length: 35 }, (_, index) => {
              const day = index - 4;
              const entry = filteredEntries.find(
                (item) => Number(item.entryDate.slice(-2)) === day,
              );
              return (
                <button
                  key={index}
                  className={entry ? "has-entry" : ""}
                  type="button"
                  disabled={!entry}
                  onClick={() => entry && setSelected(entry)}
                >
                  {day > 0 && day <= 31 ? <span>{day}</span> : null}
                  {entry ? <i aria-label={`${day}日有记录`} /> : null}
                </button>
              );
            })}
          </div>
        </section>
      ) : filteredEntries.length > 0 ? (
        <section className="history-list" aria-label="历史记录列表">
          {filteredEntries.map((entry) => {
            const items = relatedItems(entry);
            return (
              <article className="history-card" key={entry.id}>
                <div className="history-date">
                  <strong>{entry.entryDate.slice(-2)}</strong>
                  <span>8月</span>
                </div>
                <div className="history-body">
                  <div className="badge-row">
                    <StatusBadge tone={entry.processingStatus === "processing_failed" ? "danger" : "accent"}>
                      {processingLabels[entry.processingStatus]}
                    </StatusBadge>
                    <StatusBadge tone="success">
                      {items.filter((item) => item.confirmationStatus === "confirmed").length} 条已纳入日报
                    </StatusBadge>
                  </div>
                  <p>{entry.rawText}</p>
                  <div className="history-tags">
                    {[...new Set(items.flatMap((item) => item.tags))].map((item) => (
                      <span key={item}>#{item}</span>
                    ))}
                  </div>
                </div>
                <div className="history-actions">
                  <button
                    className="button ghost small"
                    type="button"
                    aria-label={`查看 ${entry.entryDate} 详情`}
                    onClick={() => setSelected(entry)}
                  >
                    查看详情
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    className="icon-button danger"
                    type="button"
                    aria-label={`删除 ${entry.entryDate} 记录`}
                    onClick={() => setDeleteTarget(entry)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="empty-state history-empty">
          <Search size={26} aria-hidden="true" />
          <h3>没有符合条件的记录</h3>
          <p>筛选条件会保留，你可以修改关键词或一键清除。</p>
          <button className="button secondary" type="button" onClick={clearFilters}>
            清除筛选
          </button>
        </section>
      )}

      {deletedIds.length > 0 ? (
        <button className="undo-bar" type="button" onClick={() => setDeletedIds([])}>
          <RotateCcw size={15} aria-hidden="true" />
          恢复本次隐藏的记录
        </button>
      ) : null}

      {selected ? (
        <div className="drawer-backdrop" role="presentation" onMouseDown={() => setSelected(null)}>
          <aside
            className="detail-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="记录详情"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <p className="section-kicker">{selected.entryDate}</p>
                <h2>工作证据时间线</h2>
              </div>
              <button className="icon-button" type="button" aria-label="关闭详情" onClick={() => setSelected(null)}>
                <X size={18} aria-hidden="true" />
              </button>
            </header>

            <section>
              <span className="timeline-step">01</span>
              <div>
                <h3>原始输入</h3>
                <p>{selected.rawText}</p>
                <code>来源 ID · {selected.id}</code>
              </div>
            </section>
            <section>
              <span className="timeline-step">02</span>
              <div>
                <h3>AI 整理摘要</h3>
                {selectedItems.map((item) => (
                  <article className="drawer-item" key={item.id}>
                    <strong>{item.title}</strong>
                    <p>{item.action}</p>
                    <code>来源 ID · {item.rawEntryId}</code>
                  </article>
                ))}
              </div>
            </section>
            <section>
              <span className="timeline-step">03</span>
              <div>
                <h3>版本时间线</h3>
                {selectedVersions.length > 0 ? selectedVersions.map((version) => {
                  const report = reports.find((item) => item.id === version.reportId);
                  return (
                    <article className="drawer-item" key={version.id}>
                      <strong>版本 {version.versionNumber} · {version.generatedBy === "ai" ? "AI 草稿" : "人工修改稿"}</strong>
                      <p>{report?.status === "confirmed" ? "最终版本已确认" : "当前仍为草稿"}</p>
                    </article>
                  );
                }) : <p className="muted-copy">尚未生成关联报告版本。</p>}
              </div>
            </section>
          </aside>
        </div>
      ) : null}

      {deleteTarget ? (
        <div className="confirm-popover" role="dialog" aria-label="确认删除记录">
          <strong>确认暂时隐藏这条记录？</strong>
          <p>这只会从当前列表隐藏，不删除已保存的原始数据，并且可以立即恢复。</p>
          <div className="button-row">
            <button className="button ghost small" type="button" onClick={() => setDeleteTarget(null)}>取消</button>
            <button
              className="button primary small"
              type="button"
              onClick={() => {
                setDeletedIds((current) => [...current, deleteTarget.id]);
                setDeleteTarget(null);
              }}
            >
              暂时隐藏
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
