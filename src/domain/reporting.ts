import type {
  DailyReportSource,
  GeneratedReportDraft,
  ProgressStatus,
  WorkItem,
} from "./types";
import {
  DEFAULT_DAILY_REPORT_TEMPLATE,
  DEFAULT_REPORT_PROFILE,
  type ReportProfile,
} from "./report-profile";

const progressLabels: Record<ProgressStatus, string> = {
  planned: "待开始",
  in_progress: "进行中",
  blocked: "受阻",
  completed: "已完成",
  pending_review: "待确认",
};

const strongClaims = [
  "已解决",
  "已上线",
  "完成闭环",
  "显著提升",
  "大幅提升",
  "彻底解决",
];

const accuracyCriticalFields = new Set([
  "title",
  "action",
  "progressStatus",
  "resultObject",
  "verificationStatus",
  "splitBoundary",
]);

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function renderFactLine(item: WorkItem): string {
  const result = item.result ? `；结果：${item.result}` : "";
  const next = item.nextStep ? `；下一步：${item.nextStep}` : "";
  return `- ${item.title}：${item.action}（${progressLabels[item.progressStatus]}）${result}${next}`;
}

export interface DailyReportOptions extends Partial<ReportProfile> {
  reportDate?: string;
}

function formatReportDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return date;
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

function sentence(parts: Array<string | null>): string {
  const content = parts
    .filter((part): part is string => Boolean(part))
    .map((part) => part.replace(/[。；，,;\s]+$/u, ""))
    .join("；");
  return content ? `${content}。` : "";
}

function renderCompletedItem(item: WorkItem, index: number): string {
  return [
    `${index + 1}. ${item.title}`,
    sentence([
      item.action,
      item.result ? `当前结果：${item.result}` : null,
      item.progressStatus !== "completed"
        ? `当前状态：${progressLabels[item.progressStatus]}`
        : null,
      item.blockers ? `问题：${item.blockers}` : null,
    ]),
  ].join("\n");
}

function renderDailyBriefing(
  confirmed: WorkItem[],
  reportDate: string,
  profile: ReportProfile,
): string {
  const signature = [profile.chineseName, profile.englishName]
    .filter(Boolean)
    .join(" ");
  const plans = confirmed.filter((item) => item.nextStep);
  const values: Record<string, string> = {
    "{date}": formatReportDate(reportDate),
    "{signature}": signature ? `｜${signature}` : "",
    "{core}": confirmed.map((item) => item.title).join("；"),
    "{completed}": confirmed.map(renderCompletedItem).join("\n\n"),
    "{plans}": plans.length
      ? plans
          .map((item, index) => `${index + 1}. ${item.title}：${sentence([item.nextStep])}`)
          .join("\n")
      : "1. 暂无明确计划，待补充。",
  };

  return Object.entries(values).reduce(
    (content, [token, value]) => content.replaceAll(token, value),
    profile.dailyTemplate,
  );
}

export function createDailyReport(
  items: WorkItem[],
  options: DailyReportOptions = {},
): GeneratedReportDraft {
  const confirmed = items.filter((item) => item.confirmationStatus === "confirmed");

  if (confirmed.length === 0) {
    return {
      factContent: "",
      briefingContent: "",
      sourceItemIds: [],
      sourceReportIds: [],
      warnings: ["今天的工作对话尚未结束，暂不能生成日报正文。"],
    };
  }

  const completed = confirmed.filter((item) => item.progressStatus === "completed");
  const active = confirmed.filter((item) => item.progressStatus !== "completed");
  const blockers = confirmed.filter((item) => item.blockers);
  const plans = confirmed.filter((item) => item.nextStep);
  const warnings = confirmed.flatMap((item) =>
    item.missingFields
      .filter((field) => accuracyCriticalFields.has(field))
      .map((field) => `${item.title}：${field} 待补充`),
  );

  const section = (title: string, rows: WorkItem[], renderer: (item: WorkItem) => string) =>
    `${title}\n${rows.length ? rows.map(renderer).join("\n") : "- 无"}`;
  const profile: ReportProfile = {
    chineseName: options.chineseName?.trim() ?? DEFAULT_REPORT_PROFILE.chineseName,
    englishName: options.englishName?.trim() ?? DEFAULT_REPORT_PROFILE.englishName,
    dailyTemplate:
      options.dailyTemplate?.trim() || DEFAULT_DAILY_REPORT_TEMPLATE,
  };
  const reportDate =
    options.reportDate ?? confirmed[0]?.createdAt.slice(0, 10) ?? "";

  return {
    factContent: [
      section("今日完成", completed, renderFactLine),
      section("进行中事项", active, renderFactLine),
      section("问题与风险", blockers, (item) => `- ${item.title}：${item.blockers}`),
      section("明日计划", plans, (item) => `- ${item.title}：${item.nextStep}`),
    ].join("\n\n"),
    briefingContent: renderDailyBriefing(confirmed, reportDate, profile),
    sourceItemIds: confirmed.map((item) => item.id),
    sourceReportIds: [],
    warnings,
  };
}

export function createWeeklyReport(sources: DailyReportSource[]): GeneratedReportDraft {
  const confirmed = sources.filter(({ report }) => report.status === "confirmed");

  if (confirmed.length === 0) {
    return {
      factContent: "",
      briefingContent: "",
      sourceItemIds: [],
      sourceReportIds: [],
      warnings: ["没有已确认日报，暂不能生成周报正文。"],
    };
  }

  const unconfirmedCount = sources.length - confirmed.length;
  return {
    factContent: confirmed
      .map(
        ({ report, version }) =>
          `${report.periodStart}\n${version.factContent}`,
      )
      .join("\n\n"),
    briefingContent: confirmed
      .map(({ version }) => version.briefingContent)
      .join("\n"),
    sourceItemIds: unique(
      confirmed.flatMap(({ version }) => version.sourceItemIds),
    ),
    sourceReportIds: confirmed.map(({ report }) => report.id),
    warnings:
      unconfirmedCount > 0
        ? [`另有 ${unconfirmedCount} 份未确认日报未进入正文。`]
        : [],
  };
}

export function shouldAskFollowup(item: WorkItem, completedRounds: number): boolean {
  if (completedRounds >= 2) {
    return false;
  }

  return item.missingFields.some((field) => accuracyCriticalFields.has(field));
}

export function findUnsupportedClaims(content: string, sourceTexts: string[]): string[] {
  const sources = sourceTexts.join("\n");
  const numberClaims = content.match(/\d+(?:\.\d+)?%?/g) ?? [];
  const unsupportedNumbers = numberClaims.filter((claim) => !sources.includes(claim));
  const unsupportedStrongClaims = strongClaims.filter(
    (claim) => content.includes(claim) && !sources.includes(claim),
  );
  return unique([...unsupportedNumbers, ...unsupportedStrongClaims]);
}

export function validateSourceIds(sourceIds: string[], validIds: string[]): boolean {
  const valid = new Set(validIds);
  return sourceIds.length > 0 && sourceIds.every((id) => valid.has(id));
}
