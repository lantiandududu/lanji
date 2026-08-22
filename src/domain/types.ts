export type ProcessingStatus = "saved" | "processing_failed" | "processed";
export type ConfirmationStatus = "pending" | "confirmed" | "ignored";
export type ProgressStatus =
  | "planned"
  | "in_progress"
  | "blocked"
  | "completed"
  | "pending_review";
export type ReportStatus = "draft" | "confirmed";
export type ReportType = "daily" | "weekly";
export type GeneratedBy = "ai" | "user" | "system_import";
export type PreferenceStatus = "candidate" | "enabled" | "disabled";
export type ConversationRole = "user" | "assistant" | "system";
export type ConversationMessageType =
  | "raw_input"
  | "extraction_summary"
  | "followup_question"
  | "followup_answer"
  | "status_update";
export type HistoricalSummaryType =
  | "monthly"
  | "yearly"
  | "achievements"
  | "work_summary";
export type AttachmentKind = "image" | "file";
export type AttachmentStorage = "local" | "supabase";

export interface RawAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  storage: AttachmentStorage;
  storageKey: string;
  createdAt: string;
}

export interface RawEntry {
  id: string;
  userId: string;
  entryDate: string;
  rawText: string;
  attachments: RawAttachment[];
  processingStatus: ProcessingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface WorkItem {
  id: string;
  userId: string;
  rawEntryId: string;
  projectId: string | null;
  title: string;
  workType: string | null;
  goal: string | null;
  action: string;
  progressStatus: ProgressStatus;
  result: string | null;
  collaborators: string[];
  blockers: string | null;
  nextStep: string | null;
  tags: string[];
  evidence: string[];
  missingFields: string[];
  confidence: number;
  confirmationStatus: ConfirmationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FollowupMessage {
  id: string;
  workItemId: string;
  round: 1 | 2;
  question: string;
  answer: string | null;
  status: "pending" | "answered" | "skipped";
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  userId: string;
  entryDate: string;
  role: ConversationRole;
  messageType: ConversationMessageType;
  content: string;
  rawEntryId: string | null;
  workItemIds: string[];
  followupMessageId: string | null;
  createdAt: string;
}

export interface HistoricalSummarySection {
  heading: string;
  content: string;
}

export interface HistoricalSummary {
  id: string;
  userId: string;
  summaryType: HistoricalSummaryType;
  periodStart: string;
  periodEnd: string;
  title: string;
  overview: string;
  highlights: string[];
  sections: HistoricalSummarySection[];
  sourceEntryIds: string[];
  sourceItemIds: string[];
  sourceMessageIds: string[];
  generatedBy: "ai" | "system";
  providerId: string | null;
  model: string | null;
  createdAt: string;
}

export interface Report {
  id: string;
  userId: string;
  reportType: ReportType;
  periodStart: string;
  periodEnd: string;
  status: ReportStatus;
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReportVersion {
  id: string;
  reportId: string;
  versionNumber: number;
  factContent: string;
  briefingContent: string;
  sourceItemIds: string[];
  generatedBy: GeneratedBy;
  createdAt: string;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  status: "active" | "archived";
  createdAt: string;
  updatedAt: string;
}

export interface WritingPreference {
  id: string;
  userId: string;
  preferenceType: "tone" | "structure" | "wording";
  content: string;
  source: "manual" | "edit_diff";
  status: PreferenceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DailyReportSource {
  report: Report;
  version: ReportVersion;
}

export interface GeneratedReportDraft {
  factContent: string;
  briefingContent: string;
  sourceItemIds: string[];
  sourceReportIds: string[];
  warnings: string[];
}
