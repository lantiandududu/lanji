"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  AI_SELECTION_KEY,
  parseAiSelection,
  type AiProviderId,
  type AiProviderPublicInfo,
} from "./ai-config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import {
  ATTACHMENT_BUCKET,
  attachmentKind,
  deleteLocalAttachment,
  safeStorageName,
  saveLocalAttachment,
  validateAttachmentFiles,
} from "@/lib/attachment-storage";
import {
  createMockExtraction,
  extractionApiResponseSchema,
  materializeExtraction,
} from "./extraction";
import {
  buildConversationTimeline,
  createLocalHistoricalSummary,
  historicalSummaryDraftSchema,
} from "./history";
import {
  createFreshUserState,
  LOCAL_STATE_KEY,
  parseLocalState,
  parsePersistedState,
  serializePersistedState,
  toPersistedState,
  withRuntimeState,
} from "./persistence";
import { dailyReportId, localDateKey, reportPeriodFromId } from "./periods";
import {
  DEFAULT_REPORT_PROFILE,
  REPORT_PROFILE_KEY,
  missingRequiredTemplateFields,
  parseReportProfile,
  type ReportProfile,
} from "./report-profile";
import type {
  ConversationMessage,
  FollowupMessage,
  HistoricalSummary,
  HistoricalSummaryType,
  PreferenceStatus,
  Project,
  RawAttachment,
  RawEntry,
  Report,
  ReportVersion,
  WorkItem,
  WritingPreference,
} from "./types";

export interface DemoNotice {
  type: "success" | "warning" | "error" | "info";
  message: string;
}

export interface DemoState {
  rawEntries: RawEntry[];
  workItems: WorkItem[];
  followups: FollowupMessage[];
  conversationMessages: ConversationMessage[];
  historicalSummaries: HistoricalSummary[];
  reports: Report[];
  reportVersions: ReportVersion[];
  projects: Project[];
  preferences: WritingPreference[];
  notice: DemoNotice | null;
}

export interface RuntimeState {
  aiMode: "checking" | "unconfigured" | "live";
  aiProviderId: AiProviderId;
  aiModel: string;
  aiProviders: AiProviderPublicInfo[];
  credentialStore: string;
  aiCallCount: number;
  storageMode: "local" | "supabase";
  supabaseConfigured: boolean;
  authenticated: boolean;
  userId: string | null;
  userEmail: string | null;
  syncStatus: "idle" | "loading" | "saving" | "saved" | "error";
}

export interface AiConnectionResult {
  success: boolean;
  message: string;
  testSucceeded?: boolean;
  model?: string;
  latencyMs?: number;
}

export const emptyDemoState: DemoState = {
  rawEntries: [],
  workItems: [],
  followups: [],
  conversationMessages: [],
  historicalSummaries: [],
  reports: [],
  reportVersions: [],
  projects: [],
  preferences: [],
  notice: null,
};

const defaultDemoState: DemoState = emptyDemoState;

const initialRuntimeState: RuntimeState = {
  aiMode: "checking",
  aiProviderId: "moonshot",
  aiModel: "kimi-k2.6",
  aiProviders: [
    { id: "moonshot", name: "Kimi", description: "适合中文长文本与工作记录整理", endpointHost: "api.moonshot.cn", docsUrl: "https://platform.kimi.com/docs/api/overview", configured: false, models: ["kimi-k3", "kimi-k2.7-code", "kimi-k2.7-code-highspeed", "kimi-k2.6", "kimi-k2.5", "moonshot-v1-auto", "moonshot-v1-8k", "moonshot-v1-32k", "moonshot-v1-128k", "moonshot-v1-8k-vision-preview", "moonshot-v1-32k-vision-preview", "moonshot-v1-128k-vision-preview"], defaultModel: "kimi-k2.6" },
    { id: "deepseek", name: "DeepSeek", description: "中文能力强，兼顾效果与成本", endpointHost: "api.deepseek.com", docsUrl: "https://api-docs.deepseek.com/", configured: false, models: ["deepseek-chat", "deepseek-reasoner"], defaultModel: "deepseek-chat" },
    { id: "qwen", name: "通义千问", description: "阿里云百炼提供的千问系列模型", endpointHost: "dashscope.aliyuncs.com", docsUrl: "https://help.aliyun.com/zh/model-studio/first-api-call-to-qwen", configured: false, models: ["qwen-plus", "qwen-max", "qwen-turbo"], defaultModel: "qwen-plus" },
    { id: "openai", name: "OpenAI", description: "GPT 系列通用模型", endpointHost: "api.openai.com", docsUrl: "https://developers.openai.com/api/reference/resources/models", configured: false, models: ["gpt-5.6-terra", "gpt-5.6-luna", "gpt-5.6-sol"], defaultModel: "gpt-5.6-terra" },
    { id: "gemini", name: "Google Gemini", description: "Google 的 Gemini 通用模型", endpointHost: "generativelanguage.googleapis.com", docsUrl: "https://ai.google.dev/gemini-api/docs/openai", configured: false, models: ["gemini-2.5-flash", "gemini-2.5-pro"], defaultModel: "gemini-2.5-flash" },
  ],
  credentialStore: "macOS 钥匙串",
  aiCallCount: 0,
  storageMode: "local",
  supabaseConfigured: Boolean(getSupabasePublicConfig()),
  authenticated: false,
  userId: null,
  userEmail: null,
  syncStatus: "idle",
};

interface DemoContextValue extends DemoState {
  runtime: RuntimeState;
  reportProfile: ReportProfile;
  saveRawEntry: (text: string, attachments?: RawAttachment[]) => RawEntry | null;
  uploadAttachments: (files: File[]) => Promise<RawAttachment[]>;
  processEntry: (entry: RawEntry) => Promise<boolean>;
  simulateProcessingFailure: (entryId: string) => void;
  confirmItem: (itemId: string) => void;
  ignoreItem: (itemId: string) => void;
  restoreItem: (itemId: string) => void;
  skipFollowup: (messageId: string) => void;
  answerFollowup: (messageId: string, answer: string) => boolean;
  finalizeDay: (entryDate: string) => void;
  generateHistoricalSummary: (
    summaryType: HistoricalSummaryType,
    periodStart: string,
    periodEnd: string,
  ) => Promise<HistoricalSummary | null>;
  saveReportVersion: (
    reportId: string,
    factContent: string,
    briefingContent: string,
    sourceItemIds: string[],
  ) => void;
  confirmReport: (reportId: string) => void;
  setPreferenceStatus: (preferenceId: string, status: PreferenceStatus) => void;
  saveReportProfile: (profile: ReportProfile) => void;
  addProject: (name: string) => void;
  archiveProject: (projectId: string) => void;
  saveAiCredential: (providerId: AiProviderId, apiKey: string) => Promise<AiConnectionResult>;
  testAiConnection: (providerId: AiProviderId, model: string) => Promise<AiConnectionResult>;
  deleteAiCredential: (providerId: AiProviderId) => Promise<boolean>;
  selectAiProvider: (providerId: AiProviderId) => void;
  selectAiModel: (model: string) => void;
  requestMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  exportJson: () => void;
  clearNotice: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function cloneState(state: DemoState): DemoState {
  return {
    rawEntries: [...state.rawEntries],
    workItems: [...state.workItems],
    followups: [...state.followups],
    conversationMessages: [...state.conversationMessages],
    historicalSummaries: [...state.historicalSummaries],
    reports: [...state.reports],
    reportVersions: [...state.reportVersions],
    projects: [...state.projects],
    preferences: [...state.preferences],
    notice: state.notice,
  };
}

export function DemoProvider({
  children,
  initialState,
}: {
  children: ReactNode;
  initialState?: DemoState;
}) {
  const persistenceEnabled = initialState === undefined && process.env.NODE_ENV !== "test";
  const [state, setState] = useState<DemoState>(() =>
    cloneState(initialState ?? defaultDemoState),
  );
  const [runtime, setRuntime] = useState<RuntimeState>(initialRuntimeState);
  const [reportProfile, setReportProfile] = useState<ReportProfile>(
    DEFAULT_REPORT_PROFILE,
  );
  const [hydrated, setHydrated] = useState(!persistenceEnabled);
  const [cloudReady, setCloudReady] = useState(false);
  const supabaseRef = useRef<SupabaseClient | null>(null);

  useEffect(() => {
    if (!persistenceEnabled) return;
    const stored = parseLocalState(window.localStorage.getItem(LOCAL_STATE_KEY));
    if (stored) setState(withRuntimeState(stored));
    const storedProfile = parseReportProfile(
      window.localStorage.getItem(REPORT_PROFILE_KEY),
    );
    if (storedProfile) setReportProfile(storedProfile);
    setHydrated(true);
  }, [persistenceEnabled]);

  useEffect(() => {
    if (!persistenceEnabled) {
      setRuntime((current) => ({ ...current, aiMode: "unconfigured" }));
      return;
    }

    let active = true;
    Promise.all([
      fetch("/api/ai/providers", { cache: "no-store" }),
      fetch("/api/status", { cache: "no-store" }),
    ])
      .then(async ([providersResponse, statusResponse]) => {
        if (!providersResponse.ok || !statusResponse.ok) throw new Error();
        return Promise.all([providersResponse.json(), statusResponse.json()]);
      })
      .then(([providerPayload, statusPayload]: unknown[]) => {
        if (!active) return;
        const providers =
          typeof providerPayload === "object" && providerPayload !== null &&
          "providers" in providerPayload && Array.isArray(providerPayload.providers)
            ? providerPayload.providers as AiProviderPublicInfo[]
            : initialRuntimeState.aiProviders;
        const storedSelection = parseAiSelection(
          window.localStorage.getItem(AI_SELECTION_KEY),
        );
        const storedProvider = providers.find(
          (provider) => provider.id === storedSelection?.providerId,
        );
        const selectedProvider = storedProvider?.configured
          ? storedProvider
          : providers.find((provider) => provider.configured) ?? storedProvider ?? providers[0];
        const selectedModel =
          storedSelection && selectedProvider?.models.includes(storedSelection.model)
            ? storedSelection.model
            : selectedProvider?.defaultModel ?? initialRuntimeState.aiModel;
        const storageMode =
          typeof statusPayload === "object" && statusPayload !== null &&
          "storage" in statusPayload && typeof statusPayload.storage === "object" &&
          statusPayload.storage !== null && "mode" in statusPayload.storage
            ? statusPayload.storage.mode
            : "local";
        const credentialStore =
          typeof providerPayload === "object" && providerPayload !== null &&
          "credentialStore" in providerPayload && typeof providerPayload.credentialStore === "string"
            ? providerPayload.credentialStore
            : initialRuntimeState.credentialStore;
        setRuntime((current) => ({
          ...current,
          aiMode: selectedProvider?.configured ? "live" : "unconfigured",
          aiProviderId: selectedProvider?.id ?? "moonshot",
          aiModel: selectedModel,
          aiProviders: providers,
          credentialStore,
          supabaseConfigured: storageMode === "supabase",
        }));
      })
      .catch(() => {
        if (active) setRuntime((current) => ({ ...current, aiMode: "unconfigured" }));
      });

    return () => {
      active = false;
    };
  }, [persistenceEnabled]);

  useEffect(() => {
    if (!persistenceEnabled || !hydrated) return;
    const supabase = getSupabaseBrowserClient();
    supabaseRef.current = supabase;
    if (!supabase) return;
    const client = supabase;

    let active = true;

    async function loadUserSnapshot(user: User | null) {
      if (!active) return;
      if (!user) {
        setCloudReady(false);
        const stored = parseLocalState(window.localStorage.getItem(LOCAL_STATE_KEY));
        setState(stored ? withRuntimeState(stored) : cloneState(defaultDemoState));
        setRuntime((current) => ({
          ...current,
          storageMode: "local",
          authenticated: false,
          userId: null,
          userEmail: null,
          syncStatus: "idle",
        }));
        return;
      }

      setCloudReady(false);
      setRuntime((current) => ({
        ...current,
        storageMode: "supabase",
        authenticated: true,
        userId: user.id,
        userEmail: user.email ?? null,
        syncStatus: "loading",
      }));

      const { data, error } = await client
        .from("lanji_snapshots")
        .select("payload")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      if (error) {
        setRuntime((current) => ({ ...current, syncStatus: "error" }));
        setState((current) => ({
          ...current,
          notice: { type: "error", message: "云端数据读取失败，当前不会覆盖本地记录。" },
        }));
        return;
      }

      const persisted = parsePersistedState(data?.payload);
      setState(
        persisted
          ? withRuntimeState(persisted)
          : withRuntimeState(createFreshUserState(user.id)),
      );
      setCloudReady(true);
      setRuntime((current) => ({ ...current, syncStatus: "saved" }));
    }

    void client.auth.getUser().then(({ data }) => loadUserSnapshot(data.user));
    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => void loadUserSnapshot(session?.user ?? null), 0);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [hydrated, persistenceEnabled]);

  useEffect(() => {
    if (!persistenceEnabled || !hydrated || runtime.authenticated) return;
    window.localStorage.setItem(LOCAL_STATE_KEY, serializePersistedState(state));
  }, [hydrated, persistenceEnabled, runtime.authenticated, state]);

  useEffect(() => {
    if (!persistenceEnabled || !cloudReady || !runtime.userId) return;
    const supabase = supabaseRef.current;
    if (!supabase) return;

    setRuntime((current) => ({ ...current, syncStatus: "saving" }));
    const timer = window.setTimeout(async () => {
      const { error } = await supabase.from("lanji_snapshots").upsert({
        user_id: runtime.userId,
        payload: toPersistedState(state),
        updated_at: new Date().toISOString(),
      });
      setRuntime((current) => ({
        ...current,
        syncStatus: error ? "error" : "saved",
      }));
    }, 450);

    return () => window.clearTimeout(timer);
  }, [cloudReady, persistenceEnabled, runtime.userId, state]);

  const value = useMemo<DemoContextValue>(
    () => ({
      ...state,
      runtime,
      reportProfile,
      saveRawEntry(text, attachments = []) {
        const normalized = text.trim();
        const imageCount = attachments.filter((attachment) => attachment.kind === "image").length;
        const fileCount = attachments.length - imageCount;
        const attachmentSummary = [
          imageCount > 0 ? `${imageCount} 张图片` : "",
          fileCount > 0 ? `${fileCount} 个文件` : "",
        ].filter(Boolean).join("、");
        const rawText = normalized || (attachments.length > 0
          ? `上传了${attachmentSummary}：${attachments.map((attachment) => attachment.name).join("、")}`
          : "");
        if (!rawText) {
          setState((current) => ({
            ...current,
            notice: { type: "warning", message: "先写下今天做过的事情。" },
          }));
          return null;
        }

        const timestamp = new Date().toISOString();
        const entry: RawEntry = {
          id: createId("raw"),
          userId: runtime.userId ?? "local-user",
          entryDate: localDateKey(),
          rawText,
          attachments,
          processingStatus: "saved",
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        setState((current) => ({
          ...current,
          rawEntries: [entry, ...current.rawEntries],
          conversationMessages: [
            ...current.conversationMessages,
            {
              id: createId("message"),
              userId: entry.userId,
              entryDate: entry.entryDate,
              role: "user",
              messageType: "raw_input",
              content: entry.rawText,
              rawEntryId: entry.id,
              workItemIds: [],
              followupMessageId: null,
              createdAt: timestamp,
            },
          ],
          notice: {
            type: "success",
            message: attachments.length === 0
              ? "原文已保存。现在可以开始整理。"
              : runtime.storageMode === "supabase" && attachments.some((attachment) => attachment.storage === "local")
                ? "原文与附件已保存；云端附件空间暂不可用，文件已安全保存在本机。"
                : `原文与 ${attachments.length} 个附件已保存。现在可以开始整理。`,
          },
        }));
        return entry;
      },
      async uploadAttachments(files) {
        if (files.length === 0) return [];
        const validationError = validateAttachmentFiles(files);
        if (validationError) {
          setState((current) => ({
            ...current,
            notice: { type: "warning", message: validationError },
          }));
          throw new Error(validationError);
        }

        const stored: RawAttachment[] = [];
        const supabase = supabaseRef.current;
        try {
          for (const file of files) {
            const id = createId("attachment");
            const createdAt = new Date().toISOString();
            let storage: RawAttachment["storage"] = "local";
            let storageKey = id;

            if (runtime.storageMode === "supabase" && runtime.userId && supabase) {
              const cloudKey = `${runtime.userId}/${id}/${safeStorageName(file.name)}`;
              const { error } = await supabase.storage
                .from(ATTACHMENT_BUCKET)
                .upload(cloudKey, file, {
                  contentType: file.type || "application/octet-stream",
                  upsert: false,
                });
              if (!error) {
                storage = "supabase";
                storageKey = cloudKey;
              }
            }

            if (storage === "local") {
              await saveLocalAttachment(storageKey, file);
            }

            stored.push({
              id,
              name: file.name,
              mimeType: file.type || "application/octet-stream",
              size: file.size,
              kind: attachmentKind(file.type),
              storage,
              storageKey,
              createdAt,
            });
          }
          return stored;
        } catch (error) {
          await Promise.all(stored.map(async (attachment) => {
            if (attachment.storage === "supabase" && supabase) {
              await supabase.storage.from(ATTACHMENT_BUCKET).remove([attachment.storageKey]);
            } else {
              await deleteLocalAttachment(attachment.storageKey);
            }
          }));
          const message = error instanceof Error ? error.message : "附件保存失败，请稍后重试。";
          setState((current) => ({
            ...current,
            notice: { type: "error", message },
          }));
          throw new Error(message);
        }
      },
      async processEntry(entry) {
        try {
          let result;
          if (process.env.NODE_ENV === "test") {
            const materialized = materializeExtraction(
              entry,
              createMockExtraction(entry.rawText),
            );
            result = {
              mode: "mock" as const,
              provider: runtime.aiProviderId,
              model: runtime.aiModel,
              ...materialized,
            };
          } else {
            const session = await supabaseRef.current?.auth.getSession();
            const accessToken = session?.data.session?.access_token;
            const response = await fetch("/api/ai/extract", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              },
              body: JSON.stringify({
                rawEntry: entry,
                providerId: runtime.aiProviderId,
                model: runtime.aiModel,
              }),
            });
            const payload: unknown = await response.json();
            if (!response.ok) {
              const message =
                typeof payload === "object" &&
                payload !== null &&
                "error" in payload &&
                typeof payload.error === "string"
                  ? payload.error
                  : "整理失败，但原文已经保存。";
              throw new Error(message);
            }
            result = extractionApiResponseSchema.parse(payload);
          }

          const timestamp = new Date().toISOString();
          setState((current) => ({
            ...current,
            rawEntries: current.rawEntries.map((item) =>
              item.id === entry.id
                ? { ...item, processingStatus: "processed", updatedAt: timestamp }
                : item,
            ),
            workItems: [...result.items, ...current.workItems],
            followups: [...result.followups, ...current.followups],
            conversationMessages: [
              ...current.conversationMessages,
              {
                id: createId("message"),
                userId: entry.userId,
                entryDate: entry.entryDate,
                role: "assistant",
                messageType: "extraction_summary",
                content: result.items.length > 0
                  ? `我已经记下：${result.items.map((item) => item.action).join("；")}。`
                  : "这条补充已记入今天的事实依据。",
                rawEntryId: entry.id,
                workItemIds: result.items.map((item) => item.id),
                followupMessageId: null,
                createdAt: timestamp,
              },
              ...result.followups.map((followup) => ({
                id: createId("message"),
                userId: entry.userId,
                entryDate: entry.entryDate,
                role: "assistant" as const,
                messageType: "followup_question" as const,
                content: followup.question,
                rawEntryId: entry.id,
                workItemIds: [followup.workItemId],
                followupMessageId: followup.id,
                createdAt: timestamp,
              })),
            ],
            notice: {
              type: "success",
              message: result.followups.length > 0
                ? `原文仍已保留，${result.mode === "live" ? (runtime.aiProviders.find((provider) => provider.id === result.provider)?.name ?? "AI") : "AI"}已完成整理，并提出 ${result.followups.length} 个需要补充的问题。`
                : `原文仍已保留，${result.mode === "live" ? (runtime.aiProviders.find((provider) => provider.id === result.provider)?.name ?? "AI") : "AI"}已完成整理，这段内容暂时不需要追问。`,
            },
          }));
          if (result.mode === "live") {
            setRuntime((current) => ({
              ...current,
              aiMode: "live",
              aiProviderId: result.provider,
              aiModel: result.model,
              aiCallCount: current.aiCallCount + 1,
            }));
          }
          return true;
        } catch (error) {
          const timestamp = new Date().toISOString();
          setState((current) => ({
            ...current,
            rawEntries: current.rawEntries.map((item) =>
              item.id === entry.id
                ? { ...item, processingStatus: "processing_failed", updatedAt: timestamp }
                : item,
            ),
            conversationMessages: [
              ...current.conversationMessages,
              {
                id: createId("message"),
                userId: entry.userId,
                entryDate: entry.entryDate,
                role: "system",
                messageType: "status_update",
                content: error instanceof Error
                  ? `${error.message} 原文已经保存，可以稍后重试。`
                  : "整理失败，但原文已经保存，可以稍后重试。",
                rawEntryId: entry.id,
                workItemIds: [],
                followupMessageId: null,
                createdAt: timestamp,
              },
            ],
            notice: {
              type: "error",
              message:
                error instanceof Error
                  ? `${error.message} 原文已经保存，可以稍后重试。`
                  : "整理失败，但原文已经保存。可以稍后重试。",
            },
          }));
          return false;
        }
      },
      simulateProcessingFailure(entryId) {
        const timestamp = new Date().toISOString();
        setState((current) => ({
          ...current,
          rawEntries: current.rawEntries.map((entry) =>
            entry.id === entryId
              ? { ...entry, processingStatus: "processing_failed", updatedAt: timestamp }
              : entry,
          ),
          notice: {
            type: "error",
            message: "整理失败，但原文已经保存。可以稍后重试或手动整理。",
          },
        }));
      },
      confirmItem(itemId) {
        const timestamp = new Date().toISOString();
        setState((current) => {
          const target = current.workItems.find((item) => item.id === itemId);
          const entryDate = current.rawEntries.find(
            (entry) => entry.id === target?.rawEntryId,
          )?.entryDate;
          const affectedReportId = entryDate ? dailyReportId(entryDate) : null;
          return {
            ...current,
            workItems: current.workItems.map((item) =>
              item.id === itemId
                ? { ...item, confirmationStatus: "confirmed", updatedAt: timestamp }
                : item,
            ),
            reports: current.reports.map((report) =>
              report.id === affectedReportId
                ? { ...report, status: "draft", confirmedAt: null, updatedAt: timestamp }
                : report,
            ),
            notice: { type: "success", message: "事项已确认，已进入对应日期的日报来源。" },
          };
        });
      },
      ignoreItem(itemId) {
        const timestamp = new Date().toISOString();
        setState((current) => {
          const target = current.workItems.find((item) => item.id === itemId);
          const entryDate = current.rawEntries.find(
            (entry) => entry.id === target?.rawEntryId,
          )?.entryDate;
          const affectedReportId = entryDate ? dailyReportId(entryDate) : null;
          return {
            ...current,
            workItems: current.workItems.map((item) =>
              item.id === itemId
                ? { ...item, confirmationStatus: "ignored", updatedAt: timestamp }
                : item,
            ),
            reports: target?.confirmationStatus === "confirmed"
              ? current.reports.map((report) =>
                  report.id === affectedReportId
                    ? { ...report, status: "draft", confirmedAt: null, updatedAt: timestamp }
                    : report,
                )
              : current.reports,
            notice: { type: "info", message: "事项已忽略，不会进入日报。" },
          };
        });
      },
      restoreItem(itemId) {
        setState((current) => ({
          ...current,
          workItems: current.workItems.map((item) =>
            item.id === itemId
              ? { ...item, confirmationStatus: "pending", updatedAt: new Date().toISOString() }
              : item,
          ),
        }));
      },
      skipFollowup(messageId) {
        setState((current) => {
          const message = current.followups.find((item) => item.id === messageId);
          const item = current.workItems.find((workItem) => workItem.id === message?.workItemId);
          const entry = current.rawEntries.find((rawEntry) => rawEntry.id === item?.rawEntryId);
          const timestamp = new Date().toISOString();
          return {
            ...current,
            followups: current.followups.map((followup) =>
              followup.id === messageId ? { ...followup, status: "skipped" } : followup,
            ),
            conversationMessages: entry ? [
              ...current.conversationMessages,
              {
                id: createId("message"),
                userId: entry.userId,
                entryDate: entry.entryDate,
                role: "system",
                messageType: "status_update",
                content: "这条追问暂时没有补充，缺失信息会继续保留为待确认。",
                rawEntryId: entry.id,
                workItemIds: item ? [item.id] : [],
                followupMessageId: messageId,
                createdAt: timestamp,
              },
            ] : current.conversationMessages,
            notice: { type: "info", message: "已跳过追问，缺失信息会保留为待补充。" },
          };
        });
      },
      answerFollowup(messageId, answer) {
        const normalized = answer.trim();
        if (!normalized) {
          setState((current) => ({
            ...current,
            notice: { type: "warning", message: "先写下你想补充的内容。" },
          }));
          return false;
        }

        const timestamp = new Date().toISOString();
        setState((current) => {
          const message = current.followups.find((item) => item.id === messageId);
          const target = current.workItems.find((item) => item.id === message?.workItemId);
          const entryDate = current.rawEntries.find(
            (entry) => entry.id === target?.rawEntryId,
          )?.entryDate ?? localDateKey();
          const answerEntry: RawEntry = {
            id: createId("raw"),
            userId: runtime.userId ?? "local-user",
            entryDate,
            rawText: normalized,
            attachments: [],
            processingStatus: "processed",
            createdAt: timestamp,
            updatedAt: timestamp,
          };
          const resultFields = new Set([
            "result",
            "resultObject",
            "verificationStatus",
            "progressStatus",
          ]);

          return {
            ...current,
            rawEntries: [answerEntry, ...current.rawEntries],
            conversationMessages: [
              ...current.conversationMessages,
              {
                id: createId("message"),
                userId: answerEntry.userId,
                entryDate: answerEntry.entryDate,
                role: "user",
                messageType: "followup_answer",
                content: answerEntry.rawText,
                rawEntryId: answerEntry.id,
                workItemIds: target ? [target.id] : [],
                followupMessageId: messageId,
                createdAt: timestamp,
              },
            ],
            followups: current.followups.map((item) =>
              item.id === messageId
                ? { ...item, answer: normalized, status: "answered" }
                : item,
            ),
            workItems: current.workItems.map((item) =>
              item.id === message?.workItemId
                ? {
                    ...item,
                    result: item.result ?? normalized,
                    evidence: Array.from(new Set([...item.evidence, normalized])),
                    missingFields: item.missingFields.filter((field) => !resultFields.has(field)),
                    confidence: Math.min(1, item.confidence + 0.05),
                    updatedAt: timestamp,
                  }
                : item,
            ),
            notice: { type: "success", message: "补充内容已保存，会与原始记录一起用于日报。" },
          };
        });
        return true;
      },
      finalizeDay(entryDate) {
        const timestamp = new Date().toISOString();
        setState((current) => {
          const rawEntryIds = new Set(
            current.rawEntries
              .filter((entry) => entry.entryDate === entryDate)
              .map((entry) => entry.id),
          );
          const dayItemIds = new Set(
            current.workItems
              .filter((item) => rawEntryIds.has(item.rawEntryId))
              .map((item) => item.id),
          );
          const reportId = dailyReportId(entryDate);
          return {
            ...current,
            workItems: current.workItems.map((item) =>
              dayItemIds.has(item.id) && item.confirmationStatus !== "ignored"
                ? { ...item, confirmationStatus: "confirmed", updatedAt: timestamp }
                : item,
            ),
            followups: current.followups.map((message) =>
              dayItemIds.has(message.workItemId) && message.status === "pending"
                ? { ...message, status: "skipped" as const }
                : message,
            ),
            reports: current.reports.map((report) =>
              report.id === reportId
                ? { ...report, status: "draft", confirmedAt: null, updatedAt: timestamp }
                : report,
            ),
            conversationMessages: [
              ...current.conversationMessages,
              {
                id: createId("message"),
                userId: runtime.userId ?? "local-user",
                entryDate,
                role: "assistant",
                messageType: "status_update",
                content: "当天对话已结束，已按全部保存内容生成日报草稿。",
                rawEntryId: null,
                workItemIds: [...dayItemIds],
                followupMessageId: null,
                createdAt: timestamp,
              },
            ],
            notice: {
              type: "success",
              message: "已按照今天的全部对话生成日报草稿。",
            },
          };
        });
      },
      async generateHistoricalSummary(summaryType, periodStart, periodEnd) {
        const selectedEntries = state.rawEntries.filter(
          (entry) => entry.entryDate >= periodStart && entry.entryDate <= periodEnd,
        );
        if (selectedEntries.length === 0) {
          setState((current) => ({
            ...current,
            notice: { type: "warning", message: "所选周期还没有工作对话，暂时无法生成总结。" },
          }));
          return null;
        }
        const selectedEntryIds = new Set(selectedEntries.map((entry) => entry.id));
        const selectedItems = state.workItems.filter(
          (item) => selectedEntryIds.has(item.rawEntryId) && item.confirmationStatus !== "ignored",
        );
        const timeline = buildConversationTimeline(
          state.rawEntries,
          state.workItems,
          state.followups,
          state.conversationMessages,
        );
        const timestamp = new Date().toISOString();
        let summary = createLocalHistoricalSummary({
          summaryType,
          periodStart,
          periodEnd,
          rawEntries: state.rawEntries,
          workItems: state.workItems,
          projects: state.projects,
          conversationMessages: timeline,
          userId: runtime.userId ?? "local-user",
          timestamp,
        });
        let fallbackReason: string | null = null;

        if (runtime.aiMode === "live") {
          try {
            const session = await supabaseRef.current?.auth.getSession();
            const accessToken = session?.data.session?.access_token;
            const response = await fetch("/api/ai/history-summary", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
              },
              body: JSON.stringify({
                summaryType,
                periodStart,
                periodEnd,
                rawEntries: selectedEntries,
                workItems: selectedItems,
                projects: state.projects,
                providerId: runtime.aiProviderId,
                model: runtime.aiModel,
              }),
            });
            const payload: unknown = await response.json();
            if (!response.ok) {
              fallbackReason = typeof payload === "object" && payload !== null &&
                "error" in payload && typeof payload.error === "string"
                ? payload.error
                : "AI 总结失败。";
            } else if (
              typeof payload === "object" && payload !== null &&
              "summary" in payload
            ) {
              const draft = historicalSummaryDraftSchema.parse(payload.summary);
              summary = {
                ...summary,
                ...draft,
                generatedBy: "ai",
                providerId: runtime.aiProviderId,
                model: runtime.aiModel,
              };
              setRuntime((current) => ({
                ...current,
                aiCallCount: current.aiCallCount + 1,
              }));
            }
          } catch (error) {
            fallbackReason = error instanceof Error ? error.message : "AI 总结失败。";
          }
        }

        setState((current) => ({
          ...current,
          historicalSummaries: [summary, ...current.historicalSummaries],
          notice: fallbackReason
            ? { type: "warning", message: `${fallbackReason} 已保存可追溯的本地事实版。` }
            : {
                type: "success",
                message: summary.generatedBy === "ai"
                  ? "AI 总结已保存，并保留全部来源映射。"
                  : "事实版总结已保存；连接 AI 后可生成更完整的叙述版。",
              },
        }));
        return summary;
      },
      saveReportVersion(reportId, factContent, briefingContent, sourceItemIds) {
        setState((current) => {
          const period = reportPeriodFromId(reportId);
          if (!period) {
            return {
              ...current,
              notice: { type: "error", message: "报告周期无法识别，本次修改未保存。" },
            };
          }
          const nextVersion =
            current.reportVersions.filter((version) => version.reportId === reportId).length + 1;
          const timestamp = new Date().toISOString();
          const existingReport = current.reports.find((report) => report.id === reportId);
          const report: Report = existingReport
            ? {
                ...existingReport,
                status: "draft",
                confirmedAt: null,
                updatedAt: timestamp,
              }
            : {
                id: reportId,
                userId: runtime.userId ?? "local-user",
                reportType: period.reportType,
                periodStart: period.periodStart,
                periodEnd: period.periodEnd,
                status: "draft",
                confirmedAt: null,
                createdAt: timestamp,
                updatedAt: timestamp,
              };
          return {
            ...current,
            reports: existingReport
              ? current.reports.map((item) => item.id === reportId ? report : item)
              : [...current.reports, report],
            reportVersions: [
              ...current.reportVersions,
              {
                id: createId("version"),
                reportId,
                versionNumber: nextVersion,
                factContent,
                briefingContent,
                sourceItemIds,
                generatedBy: "user",
                createdAt: timestamp,
              },
            ],
            notice: { type: "success", message: `草稿已保存为版本 ${nextVersion}。` },
          };
        });
      },
      confirmReport(reportId) {
        const timestamp = new Date().toISOString();
        setState((current) => {
          const exists = current.reports.some((report) => report.id === reportId);
          if (!exists) {
            return {
              ...current,
              notice: { type: "error", message: "请先保存报告内容，再确认最终稿。" },
            };
          }
          return {
            ...current,
            reports: current.reports.map((report) =>
              report.id === reportId
                ? { ...report, status: "confirmed", confirmedAt: timestamp, updatedAt: timestamp }
                : report,
            ),
            notice: {
              type: "success",
              message: reportId.startsWith("daily-")
                ? "日报已确认，现在可作为本周周报来源。发送仍由你决定。"
                : "周报已确认。发送仍由你决定。",
            },
          };
        });
      },
      setPreferenceStatus(preferenceId, status) {
        setState((current) => ({
          ...current,
          preferences: current.preferences.map((preference) =>
            preference.id === preferenceId
              ? { ...preference, status, updatedAt: new Date().toISOString() }
              : preference,
          ),
          notice: { type: "success", message: "写作偏好状态已更新。" },
        }));
      },
      saveReportProfile(profile) {
        const nextProfile = {
          chineseName: profile.chineseName.trim(),
          englishName: profile.englishName.trim(),
          dailyTemplate: profile.dailyTemplate.trim(),
        };
        const missingFields = missingRequiredTemplateFields(
          nextProfile.dailyTemplate,
        );
        if (!nextProfile.dailyTemplate) {
          setState((current) => ({
            ...current,
            notice: { type: "warning", message: "日报模板不能为空。" },
          }));
          return;
        }
        if (missingFields.length > 0) {
          setState((current) => ({
            ...current,
            notice: {
              type: "warning",
              message: `日报模板还缺少 ${missingFields.join("、")} 占位符。`,
            },
          }));
          return;
        }
        setReportProfile(nextProfile);
        if (persistenceEnabled) {
          window.localStorage.setItem(
            REPORT_PROFILE_KEY,
            JSON.stringify(nextProfile),
          );
        }
        setState((current) => ({
          ...current,
          notice: { type: "success", message: "日报设置已保存。" },
        }));
      },
      addProject(name) {
        const projectName = name.trim();
        if (!projectName) {
          setState((current) => ({
            ...current,
            notice: { type: "warning", message: "项目名称不能为空。" },
          }));
          return;
        }
        const timestamp = new Date().toISOString();
        setState((current) => ({
          ...current,
          projects: [
            ...current.projects,
            {
              id: createId("project"),
              userId: runtime.userId ?? "local-user",
              name: projectName,
              description: null,
              status: "active",
              createdAt: timestamp,
              updatedAt: timestamp,
            },
          ],
          notice: { type: "success", message: "项目已添加并保存。" },
        }));
      },
      archiveProject(projectId) {
        setState((current) => ({
          ...current,
          projects: current.projects.map((project) =>
            project.id === projectId
              ? { ...project, status: "archived", updatedAt: new Date().toISOString() }
              : project,
          ),
        }));
      },
      async saveAiCredential(providerId, apiKey) {
        try {
          const response = await fetch("/api/ai/providers", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              providerId,
              apiKey,
              preferredModel: runtime.aiProviderId === providerId
                ? runtime.aiModel
                : undefined,
            }),
          });
          const payload: unknown = await response.json();
          if (!response.ok) {
            const message = typeof payload === "object" && payload !== null &&
              "error" in payload && typeof payload.error === "string"
              ? payload.error
              : "API 连接失败。";
            throw new Error(message);
          }
          const data = payload as {
            models?: string[];
            selectedModel?: string;
            credentialStore?: string;
            message?: string;
            test?: { success?: boolean; model?: string; latencyMs?: number; error?: string };
          };
          const provider = runtime.aiProviders.find((item) => item.id === providerId);
          const models = data.models?.length ? data.models : provider?.models ?? [];
          const model = data.selectedModel ?? models[0] ?? provider?.defaultModel ?? "";
          setRuntime((current) => ({
            ...current,
            aiMode: "live",
            aiProviderId: providerId,
            aiModel: model,
            credentialStore: data.credentialStore ?? current.credentialStore,
            aiProviders: current.aiProviders.map((item) =>
              item.id === providerId ? { ...item, configured: true, models } : item,
            ),
          }));
          window.localStorage.setItem(AI_SELECTION_KEY, JSON.stringify({ providerId, model }));
          setState((current) => ({
            ...current,
            notice: {
              type: data.test?.success === false ? "warning" : "success",
              message: data.test?.success === false
                ? `${data.message ?? "API Key 已连接，但模型测试未通过。"} ${data.test.error ?? ""}`.trim()
                : data.message ?? `${provider?.name ?? "模型"} 已连接，可以开始整理。`,
            },
          }));
          return {
            success: true,
            message: data.test?.success === false
              ? `${data.message ?? "API Key 已连接，但模型测试未通过。"} ${data.test.error ?? ""}`.trim()
              : data.message ?? `${provider?.name ?? "模型"} 已连接。`,
            testSucceeded: data.test?.success !== false,
            model,
            latencyMs: data.test?.latencyMs,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : "API 连接失败。";
          setState((current) => ({
            ...current,
            notice: { type: "error", message },
          }));
          return { success: false, message };
        }
      },
      async testAiConnection(providerId, model) {
        try {
          const response = await fetch("/api/ai/providers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ providerId, model }),
          });
          const payload: unknown = await response.json();
          if (!response.ok) {
            const message = typeof payload === "object" && payload !== null &&
              "error" in payload && typeof payload.error === "string"
              ? payload.error
              : "模型测试失败。";
            throw new Error(message);
          }
          const data = payload as { message?: string; model?: string; latencyMs?: number };
          const message = data.message ?? "模型测试成功。";
          setState((current) => ({ ...current, notice: { type: "success", message } }));
          return {
            success: true,
            message,
            testSucceeded: true,
            model: data.model ?? model,
            latencyMs: data.latencyMs,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : "模型测试失败。";
          setState((current) => ({ ...current, notice: { type: "error", message } }));
          return { success: false, message, testSucceeded: false, model };
        }
      },
      async deleteAiCredential(providerId) {
        try {
          const response = await fetch("/api/ai/providers", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ providerId }),
          });
          if (!response.ok) throw new Error("删除 API Key 失败。");
          const provider = runtime.aiProviders.find((item) => item.id === providerId);
          setRuntime((current) => ({
            ...current,
            aiMode: current.aiProviderId === providerId ? "unconfigured" : current.aiMode,
            aiProviders: current.aiProviders.map((item) =>
              item.id === providerId ? { ...item, configured: false } : item,
            ),
          }));
          setState((current) => ({
            ...current,
            notice: { type: "info", message: `${provider?.name ?? "模型"} 的 API Key 已从安全存储中删除。` },
          }));
          return true;
        } catch (error) {
          setState((current) => ({
            ...current,
            notice: { type: "error", message: error instanceof Error ? error.message : "删除失败。" },
          }));
          return false;
        }
      },
      selectAiProvider(providerId) {
        const provider = runtime.aiProviders.find((item) => item.id === providerId);
        if (!provider) return;
        const model = provider.models.includes(provider.defaultModel)
          ? provider.defaultModel
          : provider.models[0] ?? provider.defaultModel;
        setRuntime((current) => ({
          ...current,
          aiMode: provider.configured ? "live" : "unconfigured",
          aiProviderId: providerId,
          aiModel: model,
        }));
        if (persistenceEnabled) {
          window.localStorage.setItem(AI_SELECTION_KEY, JSON.stringify({ providerId, model }));
        }
      },
      selectAiModel(model) {
        const provider = runtime.aiProviders.find((item) => item.id === runtime.aiProviderId);
        if (!provider?.models.includes(model)) return;
        setRuntime((current) => ({ ...current, aiModel: model }));
        if (persistenceEnabled) {
          window.localStorage.setItem(
            AI_SELECTION_KEY,
            JSON.stringify({ providerId: runtime.aiProviderId, model }),
          );
        }
      },
      async requestMagicLink(email) {
        const supabase = supabaseRef.current;
        const normalized = email.trim();
        if (!supabase || !normalized) {
          setState((current) => ({
            ...current,
            notice: {
              type: "warning",
              message: supabase ? "请输入登录邮箱。" : "请先配置 Supabase 项目。",
            },
          }));
          return;
        }

        const { error } = await supabase.auth.signInWithOtp({
          email: normalized,
          options: { shouldCreateUser: false, emailRedirectTo: window.location.origin },
        });
        setState((current) => ({
          ...current,
          notice: error
            ? { type: "error", message: "登录链接发送失败，请检查 Supabase 配置。" }
            : { type: "success", message: "登录链接已发送，请在邮箱中完成登录。" },
        }));
      },
      async signOut() {
        await supabaseRef.current?.auth.signOut();
      },
      exportJson() {
        const blob = new Blob([JSON.stringify(toPersistedState(state), null, 2)], {
          type: "application/json;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `lanji-export-${localDateKey()}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      clearNotice() {
        setState((current) => ({ ...current, notice: null }));
      },
    }),
    [persistenceEnabled, reportProfile, runtime, state],
  );

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext);
  if (!context) throw new Error("useDemo must be used within DemoProvider");
  return context;
}
