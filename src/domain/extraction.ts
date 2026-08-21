import { z } from "zod";
import { testCases } from "@/data/test-cases";
import { aiProviderIdSchema } from "./ai-config";
import type { FollowupMessage, RawEntry, WorkItem } from "./types";
import { progressStatusSchema, rawEntrySchema, workItemSchema } from "./schemas";

const optionalText = z.string().trim().min(1).nullable();

export const extractionDraftItemSchema = z
  .object({
    title: z.string().trim().min(1),
    workType: optionalText,
    goal: optionalText,
    action: z.string().trim().min(1),
    progressStatus: progressStatusSchema,
    result: optionalText,
    collaborators: z.array(z.string().trim().min(1)).max(20),
    blockers: optionalText,
    nextStep: optionalText,
    tags: z.array(z.string().trim().min(1)).max(12),
    evidence: z.array(z.string().trim().min(1)).max(20),
    missingFields: z.array(z.string().trim().min(1)).max(12),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export const extractionDraftSchema = z
  .object({
    items: z.array(extractionDraftItemSchema).min(1).max(12),
    questions: z
      .array(
        z
          .object({
            itemIndex: z.number().int().min(0),
            question: z.string().trim().min(1),
          })
          .strict(),
      )
      .max(4),
  })
  .strict();

export const extractionRequestSchema = z
  .object({
    rawEntry: rawEntrySchema,
    providerId: aiProviderIdSchema.optional(),
    model: z.string().trim().min(1).max(160).optional(),
  })
  .strict();

export const extractionApiResponseSchema = z
  .object({
    mode: z.enum(["mock", "live"]),
    provider: aiProviderIdSchema,
    model: z.string().trim().min(1),
    items: z.array(workItemSchema),
    followups: z.array(
      z
        .object({
          id: z.string().trim().min(1),
          workItemId: z.string().trim().min(1),
          round: z.literal(1),
          question: z.string().trim().min(1),
          answer: z.null(),
          status: z.literal("pending"),
          createdAt: z.string().datetime({ offset: true }),
        })
        .strict(),
    ),
  })
  .strict();

export type ExtractionDraft = z.infer<typeof extractionDraftSchema>;
export type ExtractionApiResponse = z.infer<typeof extractionApiResponseSchema>;

const accuracyCriticalFields = new Set([
  "title",
  "action",
  "progressStatus",
  "resultObject",
  "verificationStatus",
  "splitBoundary",
]);

export const extractionJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["items", "questions"],
  properties: {
    items: {
      type: "array",
      minItems: 1,
      maxItems: 12,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "title",
          "workType",
          "goal",
          "action",
          "progressStatus",
          "result",
          "collaborators",
          "blockers",
          "nextStep",
          "tags",
          "evidence",
          "missingFields",
          "confidence",
        ],
        properties: {
          title: { type: "string" },
          workType: { type: ["string", "null"] },
          goal: { type: ["string", "null"] },
          action: { type: "string" },
          progressStatus: {
            type: "string",
            enum: ["planned", "in_progress", "blocked", "completed", "pending_review"],
          },
          result: { type: ["string", "null"] },
          collaborators: { type: "array", maxItems: 20, items: { type: "string" } },
          blockers: { type: ["string", "null"] },
          nextStep: { type: ["string", "null"] },
          tags: { type: "array", maxItems: 12, items: { type: "string" } },
          evidence: { type: "array", maxItems: 20, items: { type: "string" } },
          missingFields: { type: "array", maxItems: 12, items: { type: "string" } },
          confidence: { type: "number", minimum: 0, maximum: 1 },
        },
      },
    },
    questions: {
      type: "array",
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["itemIndex", "question"],
        properties: {
          itemIndex: { type: "integer", minimum: 0 },
          question: { type: "string" },
        },
      },
    },
  },
} as const;

export function createMockExtraction(rawText: string): ExtractionDraft {
  const sourceCase = testCases.find((testCase) => testCase.input === rawText.trim());

  if (sourceCase) {
    const pendingIndex = sourceCase.expectedItems.findIndex(
      (item) => item.missingFields.length > 0,
    );
    return extractionDraftSchema.parse({
      items: sourceCase.expectedItems.map((item) => ({
        title: item.title,
        workType: item.workType,
        goal: item.goal,
        action: item.action,
        progressStatus: item.progressStatus,
        result: item.result,
        collaborators: item.collaborators,
        blockers: item.blockers,
        nextStep: item.nextStep,
        tags: item.tags,
        evidence: item.evidence,
        missingFields: item.missingFields,
        confidence: item.confidence,
      })),
      questions:
        pendingIndex >= 0 && sourceCase.expectedQuestions[0]
          ? [{ itemIndex: pendingIndex, question: sourceCase.expectedQuestions[0] }]
          : [],
    });
  }

  const compact = rawText.trim().replace(/\s+/g, " ");
  const title = compact.length > 18 ? `${compact.slice(0, 18)}…` : compact;
  return extractionDraftSchema.parse({
    items: [
      {
        title,
        workType: null,
        goal: null,
        action: compact,
        progressStatus: "pending_review",
        result: null,
        collaborators: [],
        blockers: null,
        nextStep: null,
        tags: [],
        evidence: [compact],
        missingFields: ["progressStatus", "result"],
        confidence: 0.5,
      },
    ],
    questions: [{ itemIndex: 0, question: "这项工作目前进展到哪一步，是否已有可确认的结果？" }],
  });
}

export function materializeExtraction(
  rawEntry: RawEntry,
  draft: ExtractionDraft,
  timestamp = new Date().toISOString(),
): { items: WorkItem[]; followups: FollowupMessage[] } {
  const items = draft.items.map((item, index) =>
    workItemSchema.parse({
      ...item,
      id: `${rawEntry.id}-item-${index + 1}`,
      userId: rawEntry.userId,
      rawEntryId: rawEntry.id,
      projectId: null,
      confirmationStatus: "pending",
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  );

  const followups = draft.questions.flatMap((question, index) => {
    const item = items[question.itemIndex];
    if (!item || !item.missingFields.some((field) => accuracyCriticalFields.has(field))) {
      return [];
    }
    return [
      {
        id: `${rawEntry.id}-followup-${index + 1}`,
        workItemId: item.id,
        round: 1 as const,
        question: question.question,
        answer: null,
        status: "pending" as const,
        createdAt: timestamp,
      },
    ];
  });

  return { items, followups };
}
