import { z } from "zod";

const nonEmptyText = z.string().trim().min(1);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isoDateTime = z.string().datetime({ offset: true });

export const processingStatusSchema = z.enum([
  "saved",
  "processing_failed",
  "processed",
]);

export const confirmationStatusSchema = z.enum([
  "pending",
  "confirmed",
  "ignored",
]);

export const progressStatusSchema = z.enum([
  "planned",
  "in_progress",
  "blocked",
  "completed",
  "pending_review",
]);

export const rawAttachmentSchema = z
  .object({
    id: nonEmptyText,
    name: nonEmptyText,
    mimeType: z.string(),
    size: z.number().int().nonnegative(),
    kind: z.enum(["image", "file"]),
    storage: z.enum(["local", "supabase"]),
    storageKey: nonEmptyText,
    createdAt: isoDateTime,
  })
  .strict();

export const rawEntrySchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    entryDate: isoDate,
    rawText: nonEmptyText,
    attachments: z.array(rawAttachmentSchema).max(10).default([]),
    processingStatus: processingStatusSchema,
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict();

export const workItemSchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    rawEntryId: nonEmptyText,
    projectId: nonEmptyText.nullable(),
    title: nonEmptyText,
    workType: nonEmptyText.nullable(),
    goal: nonEmptyText.nullable(),
    action: nonEmptyText,
    progressStatus: progressStatusSchema,
    result: nonEmptyText.nullable(),
    collaborators: z.array(nonEmptyText),
    blockers: nonEmptyText.nullable(),
    nextStep: nonEmptyText.nullable(),
    tags: z.array(nonEmptyText),
    evidence: z.array(nonEmptyText),
    missingFields: z.array(nonEmptyText),
    confidence: z.number().min(0).max(1),
    confirmationStatus: confirmationStatusSchema,
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict();

export const followupMessageSchema = z
  .object({
    id: nonEmptyText,
    workItemId: nonEmptyText,
    round: z.union([z.literal(1), z.literal(2)]),
    question: nonEmptyText,
    answer: nonEmptyText.nullable(),
    status: z.enum(["pending", "answered", "skipped"]),
    createdAt: isoDateTime,
  })
  .strict();

export const conversationMessageSchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    entryDate: isoDate,
    role: z.enum(["user", "assistant", "system"]),
    messageType: z.enum([
      "raw_input",
      "extraction_summary",
      "followup_question",
      "followup_answer",
      "status_update",
    ]),
    content: nonEmptyText,
    rawEntryId: nonEmptyText.nullable(),
    workItemIds: z.array(nonEmptyText),
    followupMessageId: nonEmptyText.nullable(),
    createdAt: isoDateTime,
  })
  .strict();

export const historicalSummaryTypeSchema = z.enum([
  "monthly",
  "yearly",
  "achievements",
  "work_summary",
]);

export const historicalSummarySectionSchema = z
  .object({
    heading: nonEmptyText,
    content: nonEmptyText,
  })
  .strict();

export const historicalSummarySchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    summaryType: historicalSummaryTypeSchema,
    periodStart: isoDate,
    periodEnd: isoDate,
    title: nonEmptyText,
    overview: nonEmptyText,
    highlights: z.array(nonEmptyText).max(20),
    sections: z.array(historicalSummarySectionSchema).min(1).max(12),
    sourceEntryIds: z.array(nonEmptyText),
    sourceItemIds: z.array(nonEmptyText),
    sourceMessageIds: z.array(nonEmptyText),
    generatedBy: z.enum(["ai", "system"]),
    providerId: nonEmptyText.nullable(),
    model: nonEmptyText.nullable(),
    createdAt: isoDateTime,
  })
  .strict();

export const reportSchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    reportType: z.enum(["daily", "weekly"]),
    periodStart: isoDate,
    periodEnd: isoDate,
    status: z.enum(["draft", "confirmed"]),
    confirmedAt: isoDateTime.nullable(),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict();

export const reportVersionSchema = z
  .object({
    id: nonEmptyText,
    reportId: nonEmptyText,
    versionNumber: z.number().int().positive(),
    factContent: nonEmptyText,
    briefingContent: nonEmptyText,
    sourceItemIds: z.array(nonEmptyText).min(1),
    generatedBy: z.enum(["ai", "user", "system_import"]),
    createdAt: isoDateTime,
  })
  .strict();

export const projectSchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    name: nonEmptyText,
    description: nonEmptyText.nullable(),
    status: z.enum(["active", "archived"]),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict();

export const writingPreferenceSchema = z
  .object({
    id: nonEmptyText,
    userId: nonEmptyText,
    preferenceType: z.enum(["tone", "structure", "wording"]),
    content: nonEmptyText,
    source: z.enum(["manual", "edit_diff"]),
    status: z.enum(["candidate", "enabled", "disabled"]),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict();
