import { z } from "zod";
import { aiProviderIdSchema } from "./ai-config";
import {
  historicalSummarySectionSchema,
  historicalSummaryTypeSchema,
  projectSchema,
  rawEntrySchema,
  workItemSchema,
} from "./schemas";
import type {
  ConversationMessage,
  FollowupMessage,
  HistoricalSummary,
  HistoricalSummaryType,
  Project,
  RawEntry,
  WorkItem,
} from "./types";

export const historicalSummaryTypeLabels: Record<HistoricalSummaryType, string> = {
  monthly: "月报",
  yearly: "年报",
  achievements: "功绩总结",
  work_summary: "工作总结",
};

export const historicalSummaryDraftSchema = z
  .object({
    title: z.string().trim().min(1),
    overview: z.string().trim().min(1),
    highlights: z.array(z.string().trim().min(1)).max(20),
    sections: z.array(historicalSummarySectionSchema).min(1).max(12),
  })
  .strict();

export const historicalSummaryRequestSchema = z
  .object({
    summaryType: historicalSummaryTypeSchema,
    periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    rawEntries: z.array(rawEntrySchema).max(1500),
    workItems: z.array(workItemSchema).max(5000),
    projects: z.array(projectSchema).max(300),
    providerId: aiProviderIdSchema.optional(),
    model: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

export type HistoricalSummaryDraft = z.infer<typeof historicalSummaryDraftSchema>;

export function getMonthPeriod(monthKey: string): { start: string; end: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) throw new Error(`Invalid month key: ${monthKey}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const lastDay = new Date(year, month, 0).getDate();
  return { start: `${monthKey}-01`, end: `${monthKey}-${String(lastDay).padStart(2, "0")}` };
}

export function getYearPeriod(year: number): { start: string; end: string } {
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

export function getHistoryBounds(rawEntries: RawEntry[]): { start: string; end: string } {
  const dates = rawEntries.map((entry) => entry.entryDate).sort();
  const today = new Date();
  const fallback = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  return { start: dates[0] ?? fallback, end: dates.at(-1) ?? fallback };
}

export function formatHistoryPeriod(start: string, end: string): string {
  const format = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return `${year}年${month}月${day}日`;
  };
  return start === end ? format(start) : `${format(start)}—${format(end)}`;
}

function legacyMessageId(prefix: string, id: string): string {
  return `legacy-${prefix}-${id}`;
}

export function buildConversationTimeline(
  rawEntries: RawEntry[],
  workItems: WorkItem[],
  followups: FollowupMessage[],
  storedMessages: ConversationMessage[],
): ConversationMessage[] {
  const messages = [...storedMessages];
  const itemsByEntry = new Map<string, WorkItem[]>();
  for (const item of workItems) {
    itemsByEntry.set(item.rawEntryId, [...(itemsByEntry.get(item.rawEntryId) ?? []), item]);
  }
  const followupsByItem = new Map<string, FollowupMessage[]>();
  for (const followup of followups) {
    followupsByItem.set(
      followup.workItemId,
      [...(followupsByItem.get(followup.workItemId) ?? []), followup],
    );
  }
  const messageKey = (
    rawEntryId: string | null,
    messageType: ConversationMessage["messageType"],
    followupMessageId: string | null,
  ) => `${rawEntryId ?? "none"}|${messageType}|${followupMessageId ?? "none"}`;
  const storedKeys = new Set(storedMessages.map((message) =>
    messageKey(message.rawEntryId, message.messageType, message.followupMessageId),
  ));
  const storedUserEntryIds = new Set(
    storedMessages
      .filter((message) => message.role === "user" && message.rawEntryId)
      .map((message) => message.rawEntryId as string),
  );
  const hasMessage = (
    rawEntryId: string,
    messageType: ConversationMessage["messageType"],
    followupMessageId: string | null = null,
  ) => storedKeys.has(messageKey(rawEntryId, messageType, followupMessageId));

  for (const entry of rawEntries) {
    const relatedItems = itemsByEntry.get(entry.id) ?? [];
    const relatedFollowups = relatedItems.flatMap(
      (item) => followupsByItem.get(item.id) ?? [],
    );

    const hasStoredUserMessage = storedUserEntryIds.has(entry.id);
    if (!hasStoredUserMessage) {
      messages.push({
        id: legacyMessageId("raw", entry.id),
        userId: entry.userId,
        entryDate: entry.entryDate,
        role: "user",
        messageType: "raw_input",
        content: entry.rawText,
        rawEntryId: entry.id,
        workItemIds: [],
        followupMessageId: null,
        createdAt: entry.createdAt,
      });
    }

    if (entry.processingStatus === "processed" && !hasMessage(entry.id, "extraction_summary")) {
      messages.push({
        id: legacyMessageId("summary", entry.id),
        userId: entry.userId,
        entryDate: entry.entryDate,
        role: "assistant",
        messageType: "extraction_summary",
        content: relatedItems.length > 0
          ? `我已经记下：${relatedItems.map((item) => item.action).join("；")}。`
          : "这条补充已记入当天的事实依据。",
        rawEntryId: entry.id,
        workItemIds: relatedItems.map((item) => item.id),
        followupMessageId: null,
        createdAt: entry.updatedAt,
      });
    }

    if (entry.processingStatus === "processing_failed" && !hasMessage(entry.id, "status_update")) {
      messages.push({
        id: legacyMessageId("failed", entry.id),
        userId: entry.userId,
        entryDate: entry.entryDate,
        role: "system",
        messageType: "status_update",
        content: "AI 整理失败，但原文已经保留，可以稍后重试。",
        rawEntryId: entry.id,
        workItemIds: [],
        followupMessageId: null,
        createdAt: entry.updatedAt,
      });
    }

    for (const followup of relatedFollowups) {
      if (!hasMessage(entry.id, "followup_question", followup.id)) {
        messages.push({
          id: legacyMessageId("question", followup.id),
          userId: entry.userId,
          entryDate: entry.entryDate,
          role: "assistant",
          messageType: "followup_question",
          content: followup.question,
          rawEntryId: entry.id,
          workItemIds: [followup.workItemId],
          followupMessageId: followup.id,
          createdAt: followup.createdAt,
        });
      }
      if (followup.answer && !hasMessage(entry.id, "followup_answer", followup.id)) {
        messages.push({
          id: legacyMessageId("answer", followup.id),
          userId: entry.userId,
          entryDate: entry.entryDate,
          role: "user",
          messageType: "followup_answer",
          content: followup.answer,
          rawEntryId: entry.id,
          workItemIds: [followup.workItemId],
          followupMessageId: followup.id,
          createdAt: followup.createdAt,
        });
      }
    }
  }

  return messages.sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id),
  );
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function bulletLines(items: string[], empty: string): string {
  return items.length > 0 ? unique(items).map((item) => `- ${item}`).join("\n") : empty;
}

function itemFact(item: WorkItem): string {
  const result = item.result ? `；结果：${item.result}` : "";
  const next = item.nextStep ? `；下一步：${item.nextStep}` : "";
  return `${item.title}：${item.action}${result}${next}`;
}

function summaryTitle(type: HistoricalSummaryType, start: string, end: string): string {
  if (type === "monthly") return `${Number(start.slice(0, 4))}年${Number(start.slice(5, 7))}月工作月报`;
  if (type === "yearly") return `${start.slice(0, 4)}年度工作回顾`;
  if (type === "achievements") return `${formatHistoryPeriod(start, end)}功绩总结`;
  return `${formatHistoryPeriod(start, end)}工作总结`;
}

export function createLocalHistoricalSummary({
  summaryType,
  periodStart,
  periodEnd,
  rawEntries,
  workItems,
  projects,
  conversationMessages,
  userId,
  timestamp = new Date().toISOString(),
}: {
  summaryType: HistoricalSummaryType;
  periodStart: string;
  periodEnd: string;
  rawEntries: RawEntry[];
  workItems: WorkItem[];
  projects: Project[];
  conversationMessages: ConversationMessage[];
  userId: string;
  timestamp?: string;
}): HistoricalSummary {
  const entries = rawEntries.filter(
    (entry) => entry.entryDate >= periodStart && entry.entryDate <= periodEnd,
  );
  const entryIds = new Set(entries.map((entry) => entry.id));
  const items = workItems.filter(
    (item) => entryIds.has(item.rawEntryId) && item.confirmationStatus !== "ignored",
  );
  const messages = conversationMessages.filter(
    (message) => message.entryDate >= periodStart && message.entryDate <= periodEnd,
  );
  const completed = items.filter((item) => item.progressStatus === "completed");
  const active = items.filter((item) => item.progressStatus !== "completed");
  const results = items.filter((item) => item.result);
  const blockers = items.filter((item) => item.blockers);
  const nextSteps = items.filter((item) => item.nextStep);
  const recordedDays = new Set(entries.map((entry) => entry.entryDate)).size;
  const attachmentCount = entries.reduce(
    (count, entry) => count + entry.attachments.length,
    0,
  );
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));
  const projectGroups = new Map<string, WorkItem[]>();
  for (const item of items) {
    const projectName = item.projectId
      ? projectNames.get(item.projectId) ?? "未命名项目"
      : "未归类工作";
    projectGroups.set(projectName, [...(projectGroups.get(projectName) ?? []), item]);
  }
  const projectLines = [...projectGroups.entries()].map(
    ([name, group]) => `${name}：${group.map((item) => item.title).join("、")}`,
  );
  const fallbackFacts = entries.slice(0, 12).map((entry) => `${entry.entryDate}：${entry.rawText}`);
  const allFacts = items.length > 0 ? items.map(itemFact) : fallbackFacts;
  const highlights = (results.length > 0 ? results : completed)
    .slice(0, 10)
    .map(itemFact);

  const commonSections = [
    {
      heading: summaryType === "achievements" ? "可追溯成果" : "主要工作",
      content: bulletLines(
        summaryType === "achievements" ? highlights : allFacts,
        summaryType === "achievements"
          ? "本期对话尚未记录足够的完成或结果证据，因此不包装成功绩。"
          : "本期尚未形成可整理的工作事实。",
      ),
    },
    {
      heading: "项目与主题",
      content: bulletLines(projectLines, "本期记录尚未关联具体项目。"),
    },
    {
      heading: "持续推进与下一步",
      content: bulletLines(
        unique([
          ...active.map(itemFact),
          ...nextSteps.map((item) => `${item.title}：${item.nextStep}`),
        ]),
        "本期没有明确记录中的后续事项。",
      ),
    },
    {
      heading: "问题与事实边界",
      content: bulletLines(
        blockers.map((item) => `${item.title}：${item.blockers}`),
        "原始对话中没有明确记录阻塞；未写明的结果不会被补造。",
      ),
    },
  ];

  return {
    id: `summary-${summaryType}-${periodStart}-${Date.parse(timestamp)}`,
    userId,
    summaryType,
    periodStart,
    periodEnd,
    title: summaryTitle(summaryType, periodStart, periodEnd),
    overview: `本总结基于 ${recordedDays} 个记录日、${entries.length} 段原始工作对话、${attachmentCount} 个图片或文件证据和 ${items.length} 条可追溯事项生成；其中明确完成 ${completed.length} 条、记录结果 ${results.length} 条。`,
    highlights,
    sections: commonSections,
    sourceEntryIds: entries.map((entry) => entry.id),
    sourceItemIds: items.map((item) => item.id),
    sourceMessageIds: messages.map((message) => message.id),
    generatedBy: "system",
    providerId: null,
    model: null,
    createdAt: timestamp,
  };
}

export function renderHistoricalSummary(summary: HistoricalSummary): string {
  return [
    summary.title,
    "",
    summary.overview,
    ...(summary.highlights.length > 0
      ? ["", "重点成果", ...summary.highlights.map((item) => `- ${item}`)]
      : []),
    ...summary.sections.flatMap((section) => ["", section.heading, section.content]),
  ].join("\n");
}
