"use client";

import { CalendarRange, GitMerge, Info } from "lucide-react";
import { useDemo } from "@/domain/stage1-store";
import { createWeeklyReport } from "@/domain/reporting";
import {
  formatChineseShortDate,
  getWeekPeriod,
  isDateInPeriod,
  localDateKey,
  weeklyReportId,
} from "@/domain/periods";
import { PageHeader } from "./page-header";
import { ReportEditor } from "./report-editor";
import { SourceList } from "./source-list";

export function WeeklyReportView() {
  const { workItems, reports, reportVersions } = useDemo();
  const period = getWeekPeriod(localDateKey());
  const dailySources = reports
    .filter(
      (report) => report.reportType === "daily" &&
        isDateInPeriod(report.periodStart, period.start, period.end),
    )
    .map((report) => {
      const versions = reportVersions.filter((version) => version.reportId === report.id);
      const version = versions.sort((a, b) => b.versionNumber - a.versionNumber)[0];
      return version ? { report, version } : null;
    })
    .filter((source): source is NonNullable<typeof source> => Boolean(source));
  const draft = createWeeklyReport(dailySources);
  const sourceItems = workItems.filter((item) => draft.sourceItemIds.includes(item.id));
  const reportId = weeklyReportId(period.start);
  const weekly = reports.find((report) => report.id === reportId);
  const weeklyVersions = reportVersions
    .filter((version) => version.reportId === reportId)
    .sort((left, right) => right.versionNumber - left.versionNumber);
  const latestVersion = weeklyVersions[0];
  const latestMatchesSources = latestVersion
    ? [...latestVersion.sourceItemIds].sort().join("|") === [...draft.sourceItemIds].sort().join("|")
    : false;
  const factContent = latestMatchesSources ? latestVersion.factContent : draft.factContent;
  const briefingContent = latestMatchesSources ? latestVersion.briefingContent : draft.briefingContent;
  const unconfirmedCount = dailySources.filter(
    ({ report }) => report.status !== "confirmed",
  ).length;

  return (
    <div className="page-frame">
      <PageHeader
        eyebrow={`周报 · ${formatChineseShortDate(period.start)}—${formatChineseShortDate(period.end)}`}
        title="把每天连成进展"
        description="周报只读取本周已确认的日报。未确认的日报只会提示，不会进入周报正文。"
        actions={
          <div className="period-chip">
            <CalendarRange size={16} aria-hidden="true" />
            {formatChineseShortDate(period.start)}—{formatChineseShortDate(period.end)}
          </div>
        }
      />

      <section className="weekly-rule-grid" aria-label="周报生成规则">
        <article>
          <span><GitMerge size={18} /></span>
          <div>
            <strong>按事项合并进展</strong>
            <p>同一项目不按天重复罗列，而是呈现状态变化。</p>
          </div>
        </article>
        <article>
          <span><Info size={18} /></span>
          <div>
            <strong>过程与结果分开</strong>
            <p>只有动作时就写动作，没有验证结果就不包装成成果。</p>
          </div>
        </article>
      </section>

      <div className="report-layout">
        <SourceList
          items={sourceItems}
          title="已确认日报中的事项"
          emptyDescription="先在日报页确认至少一份日报，它才会成为周报来源。"
        />
        <ReportEditor
          key={`${reportId}-${draft.sourceReportIds.join("-")}`}
          reportId={weekly?.id ?? reportId}
          factContent={factContent}
          briefingContent={briefingContent}
          sourceItemIds={draft.sourceItemIds}
          warnings={draft.warnings}
          unconfirmedCount={unconfirmedCount}
        />
      </div>
    </div>
  );
}
