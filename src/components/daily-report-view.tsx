"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Layers3 } from "lucide-react";
import { useState } from "react";
import { useDemo } from "@/domain/stage1-store";
import { createDailyReport } from "@/domain/reporting";
import {
  addDays,
  dailyReportId,
  formatChineseDate,
  formatChineseShortDate,
  localDateKey,
} from "@/domain/periods";
import { PageHeader } from "./page-header";
import { ReportEditor } from "./report-editor";
import { SourceList } from "./source-list";

export function DailyReportView() {
  const { rawEntries, workItems, reports, reportVersions, reportProfile } = useDemo();
  const [showVersions, setShowVersions] = useState(false);
  const today = localDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const rawEntryIds = new Set(
    rawEntries
      .filter((entry) => entry.entryDate === selectedDate)
      .map((entry) => entry.id),
  );
  const todayItems = workItems.filter((item) => rawEntryIds.has(item.rawEntryId));
  const draft = createDailyReport(todayItems, {
    reportDate: selectedDate,
    ...reportProfile,
  });
  const sources = todayItems.filter((item) => draft.sourceItemIds.includes(item.id));
  const unconfirmedCount = todayItems.filter(
    (item) => item.confirmationStatus === "pending",
  ).length;
  const reportId = dailyReportId(selectedDate);
  const report = reports.find((item) => item.id === reportId);
  const versions = reportVersions
    .filter((version) => version.reportId === report?.id)
    .sort((left, right) => right.versionNumber - left.versionNumber);
  const latestVersion = versions[0];
  const latestMatchesSources = latestVersion
    ? [...latestVersion.sourceItemIds].sort().join("|") === [...draft.sourceItemIds].sort().join("|")
    : false;
  const factContent = latestMatchesSources ? latestVersion.factContent : draft.factContent;
  const briefingContent = latestMatchesSources ? latestVersion.briefingContent : draft.briefingContent;

  return (
    <div className="page-frame">
      <PageHeader
        eyebrow={`日报 · ${formatChineseDate(selectedDate)}`}
        title="按团队格式整理日报"
        description="提交版固定使用“今日核心、今日完成、明日计划”结构；核对版用于查漏，两版都不会增加新事实。"
        actions={
          <div className="date-stepper" aria-label="切换日期">
            <button type="button" aria-label="前一天" onClick={() => setSelectedDate((date) => addDays(date, -1))}>
              <ChevronLeft size={16} />
            </button>
            <span>{formatChineseShortDate(selectedDate)}</span>
            <button
              type="button"
              aria-label="后一天"
              disabled={selectedDate >= today}
              onClick={() => setSelectedDate((date) => addDays(date, 1))}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        }
      />

      <div className="report-meta-bar">
        <div>
          <span>报告状态</span>
          <strong>{report?.status === "confirmed" ? "已确认" : sources.length > 0 ? "待确认" : "尚未生成"}</strong>
        </div>
        <div>
          <span>事实来源</span>
          <strong>{sources.length} 项</strong>
        </div>
        <div>
          <span>版本记录</span>
          <strong>{versions.length} 版</strong>
        </div>
        <button className="text-button version-button" type="button" onClick={() => setShowVersions((open) => !open)}>
          <Layers3 size={15} aria-hidden="true" />
          {showVersions ? "收起版本" : "查看版本"}
        </button>
      </div>

      {showVersions ? (
        <section className="version-timeline" aria-label="日报版本历史">
          {versions.length === 0 ? (
            <p className="muted-copy">还没有保存过日报版本。</p>
          ) : versions.map((version) => (
            <article key={version.id}>
              <strong>版本 {version.versionNumber}</strong>
              <span>{version.generatedBy === "ai" ? "AI 草稿" : "人工修改"}</span>
              <time>{version.createdAt.slice(0, 16).replace("T", " ")}</time>
            </article>
          ))}
        </section>
      ) : null}

      <div className="report-layout">
        <SourceList items={sources} />
        <ReportEditor
          key={`${reportId}-${draft.sourceItemIds.join("-")}`}
          reportId={reportId}
          factContent={factContent}
          briefingContent={briefingContent}
          sourceItemIds={draft.sourceItemIds}
          warnings={draft.warnings}
          unconfirmedCount={unconfirmedCount}
        />
      </div>

      {sources.length === 0 ? (
        <Link className="button secondary empty-action" href="/">
          返回工作台继续记录
        </Link>
      ) : null}
    </div>
  );
}
