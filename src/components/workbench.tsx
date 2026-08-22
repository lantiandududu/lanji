"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileCheck2,
  FileText,
  ImagePlus,
  Paperclip,
  Save,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { dailyReportId, formatChineseDate, localDateKey } from "@/domain/periods";
import { useDemo } from "@/domain/stage1-store";
import type { FollowupMessage, RawAttachment } from "@/domain/types";
import {
  formatAttachmentSize,
  validateAttachmentFiles,
} from "@/lib/attachment-storage";
import { AiConnectionSummary } from "./ai-connection-summary";
import { AttachmentGallery } from "./attachment-gallery";
import { PageHeader } from "./page-header";

const processingLabels = {
  saved: "原文已保存",
  processing_failed: "AI 整理失败",
  processed: "AI 已记录",
};

interface PendingUpload {
  id: string;
  file: File;
  previewUrl: string | null;
}

function pendingUpload(file: File): PendingUpload {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(16).slice(2)}`,
    file,
    previewUrl:
      file.type.startsWith("image/") && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : null,
  };
}

function releasePendingUpload(upload: PendingUpload) {
  if (upload.previewUrl && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(upload.previewUrl);
  }
}

function imageFilesFromClipboard(clipboardData: DataTransfer): File[] {
  const images = Array.from(clipboardData.files ?? []).filter((file) =>
    file.type.startsWith("image/"),
  );

  for (const item of Array.from(clipboardData.items ?? [])) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (file && (item.type.startsWith("image/") || file.type.startsWith("image/"))) {
      images.push(file);
    }
  }

  const seen = new Set<string>();
  return images.filter((file) => {
    const key = `${file.name}-${file.size}-${file.lastModified}-${file.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function FollowupPrompt({
  message,
  onAnswer,
  onSkip,
}: {
  message: FollowupMessage;
  onAnswer: (answer: string) => boolean;
  onSkip: () => void;
}) {
  const [answer, setAnswer] = useState("");

  if (message.status === "answered") {
    return (
      <div className="conversation-resolution">
        <CheckCircle2 size={14} aria-hidden="true" />
        <span>这个问题已经补充，答案已保留在原始记录中。</span>
      </div>
    );
  }

  if (message.status === "skipped") {
    return (
      <div className="conversation-resolution muted">
        <span>这个问题暂时不补充，日报会保留事实边界。</span>
      </div>
    );
  }

  return (
    <div className="conversation-question">
      <p>{message.question}</p>
      <textarea
        aria-label={`回答：${message.question}`}
        value={answer}
        onChange={(event) => setAnswer(event.target.value)}
        rows={2}
        placeholder="能补充就说，不确定也可以直接跳过。"
      />
      <div className="conversation-question-actions">
        <button
          className="button secondary small"
          type="button"
          onClick={() => {
            if (onAnswer(answer)) setAnswer("");
          }}
        >
          补充这条
        </button>
        <button className="text-button" type="button" onClick={onSkip}>
          暂时无法补充
        </button>
      </div>
    </div>
  );
}

export function Workbench() {
  const router = useRouter();
  const {
    rawEntries,
    workItems,
    followups,
    reports,
    reportVersions,
    notice,
    runtime,
    saveRawEntry,
    uploadAttachments,
    processEntry,
    skipFollowup,
    answerFollowup,
    finalizeDay,
  } = useDemo();
  const [input, setInput] = useState("");
  const [processing, setProcessing] = useState(false);
  const [busyPhase, setBusyPhase] = useState<"uploading" | "processing" | null>(null);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingUploadsRef = useRef<PendingUpload[]>([]);
  const today = localDateKey();
  const todayEntries = rawEntries.filter((entry) => entry.entryDate === today);
  const todayEntryIds = new Set(todayEntries.map((entry) => entry.id));
  const todayItems = workItems.filter((item) => todayEntryIds.has(item.rawEntryId));
  const todayAttachmentCount = todayEntries.reduce(
    (count, entry) => count + entry.attachments.length,
    0,
  );
  const todayItemIds = new Set(todayItems.map((item) => item.id));
  const todayFollowups = followups.filter((message) => todayItemIds.has(message.workItemId));
  const pendingFollowups = todayFollowups.filter((message) => message.status === "pending");
  const reportId = dailyReportId(today);
  const todayReport = reports.find((report) => report.id === reportId);
  const todayVersions = reportVersions.filter((version) => version.reportId === reportId);
  const chronologicalEntries = [...todayEntries].sort(
    (left, right) => left.createdAt.localeCompare(right.createdAt),
  );
  const activeProvider = runtime.aiProviders.find(
    (provider) => provider.id === runtime.aiProviderId,
  );

  useEffect(() => {
    pendingUploadsRef.current = pendingUploads;
  }, [pendingUploads]);

  useEffect(() => () => {
    pendingUploadsRef.current.forEach(releasePendingUpload);
  }, []);

  function addFiles(files: File[]) {
    if (files.length === 0) return;
    const known = new Set(
      pendingUploads.map(({ file }) => `${file.name}-${file.size}-${file.lastModified}`),
    );
    const unique = files.filter((file) => {
      const key = `${file.name}-${file.size}-${file.lastModified}`;
      if (known.has(key)) return false;
      known.add(key);
      return true;
    });
    const combinedFiles = [...pendingUploads.map((upload) => upload.file), ...unique];
    const validationError = validateAttachmentFiles(combinedFiles);
    if (validationError) {
      setAttachmentError(validationError);
      return;
    }
    setAttachmentError(null);
    setPendingUploads((current) => [...current, ...unique.map(pendingUpload)]);
  }

  function clearPendingUploads() {
    pendingUploadsRef.current.forEach(releasePendingUpload);
    pendingUploadsRef.current = [];
    setPendingUploads([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSave() {
    const normalized = input.trim();
    const finishIntent =
      /(?:这就是|以上就是).*(?:今天|今日).*(?:全部|所有).*(?:工作|内容)|(?:帮我).*(?:整理|生成).*日报/.test(normalized);

    if (finishIntent && todayItems.length > 0 && pendingUploads.length === 0) {
      setInput("");
      finalizeDay(today);
      router.push("/daily");
      return;
    }

    let attachments: RawAttachment[] = [];
    if (pendingUploads.length > 0) {
      setProcessing(true);
      setBusyPhase("uploading");
      try {
        attachments = await uploadAttachments(pendingUploads.map((upload) => upload.file));
      } catch {
        setProcessing(false);
        setBusyPhase(null);
        return;
      }
    }

    const entry = saveRawEntry(input, attachments);
    if (!entry) {
      setProcessing(false);
      setBusyPhase(null);
      return;
    }
    setInput("");
    clearPendingUploads();
    setProcessing(true);
    setBusyPhase("processing");
    await processEntry(entry);
    setProcessing(false);
    setBusyPhase(null);
  }

  function handleFinishDay() {
    finalizeDay(today);
    router.push("/daily");
  }

  return (
    <div className="page-frame">
      <PageHeader
        eyebrow={formatChineseDate(today, true)}
        title="和 AI 记录今天"
        description="像聊天一样说你做了什么，也可以上传或粘贴工作截图。原文与附件会先保存，最后再一次性整理成日报。"
      />

      <section className="stats-grid" aria-label="今日状态">
        <article className="stat-card">
          <div>
            <strong>{todayEntries.length}</strong>
            <span>今日原始记录</span>
          </div>
        </article>
        <article className="stat-card">
          <div>
            <strong>{todayAttachmentCount}</strong>
            <span>今日图片与文件</span>
          </div>
        </article>
        <article className="stat-card">
          <div>
            <strong>{pendingFollowups.length}</strong>
            <span>AI 待补充问题</span>
          </div>
        </article>
        <article className="stat-card">
          <div>
            <strong>{todayVersions.length}</strong>
            <span>{todayReport?.status === "confirmed" ? "已确认日报版本" : "已保存日报版本"}</span>
          </div>
        </article>
      </section>

      {notice ? (
        <div className={`notice ${notice.type}`} role="status" aria-live="polite">
          {notice.type === "error" || notice.type === "warning" ? (
            <AlertTriangle size={17} aria-hidden="true" />
          ) : (
            <FileCheck2 size={17} aria-hidden="true" />
          )}
          <span>{notice.message}</span>
        </div>
      ) : null}

      <section className="conversation-card" aria-label="今日工作对话">
        <header className="conversation-card-header">
          <div>
            <p className="section-kicker">今日工作对话</p>
            <h2>你说事实，AI 负责记与问</h2>
          </div>
          <AiConnectionSummary
            mode={runtime.aiMode}
            providerName={activeProvider?.name ?? "AI"}
            model={runtime.aiModel}
            credentialStore={runtime.credentialStore}
          />
        </header>

        {runtime.aiMode === "checking" ? (
          <div className="conversation-setup-note">
            <span>正在从系统钥匙串恢复你上次保存的连接，无需重新输入 API Key。</span>
          </div>
        ) : runtime.aiMode === "unconfigured" ? (
          <div className="conversation-setup-note">
            <span>原文仍可保存；连接模型后才会进行 AI 整理和追问。</span>
            <Link href="/settings">
              前往设置 <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        ) : null}

        <div className="conversation-stream" aria-live="polite">
          {chronologicalEntries.length === 0 ? (
            <div className="conversation-empty">
              <Sparkles size={22} aria-hidden="true" />
              <h3>从你的第一句开始</h3>
              <p>这里不会预设你的项目或工作内容。</p>
            </div>
          ) : chronologicalEntries.map((entry) => {
            const relatedItems = todayItems.filter((item) => item.rawEntryId === entry.id);
            const relatedItemIds = new Set(relatedItems.map((item) => item.id));
            const relatedFollowups = todayFollowups.filter((message) =>
              relatedItemIds.has(message.workItemId),
            );

            return (
              <div className="conversation-turn" key={entry.id}>
                <article className="conversation-message user-message">
                  <div className="conversation-avatar"><UserRound size={16} aria-hidden="true" /></div>
                  <div>
                    <span>你</span>
                    <p>{entry.rawText}</p>
                    <AttachmentGallery attachments={entry.attachments} compact />
                    <small>{entry.entryDate} · 原文已保存</small>
                  </div>
                </article>

                <article className="conversation-message ai-message">
                  <div className="conversation-avatar"><Bot size={16} aria-hidden="true" /></div>
                  <div>
                    <span>{activeProvider?.name ?? "AI"}</span>
                    <p className="ai-state-label">{processingLabels[entry.processingStatus]}</p>
                    {entry.processingStatus === "processed" ? (
                      relatedItems.length > 0 ? (
                        <>
                          <p>
                            我已经记下：{relatedItems.map((item) => item.action).join("；")}。
                          </p>
                          {relatedFollowups.length === 0 ? (
                            <p className="ai-complete-note">这段内容暂时没有必须追问的地方。</p>
                          ) : relatedFollowups.map((message) => (
                            <FollowupPrompt
                              key={message.id}
                              message={message}
                              onAnswer={(answer) => answerFollowup(message.id, answer)}
                              onSkip={() => skipFollowup(message.id)}
                            />
                          ))}
                        </>
                      ) : (
                        <p>这条补充也已记入今天的事实依据。</p>
                      )
                    ) : entry.processingStatus === "processing_failed" ? (
                      <button
                        className="text-button"
                        type="button"
                        disabled={processing}
                        onClick={() => {
                          setProcessing(true);
                          void processEntry(entry).finally(() => setProcessing(false));
                        }}
                      >
                        重试 AI 整理
                      </button>
                    ) : (
                      <p>原文已经安全保存，正在等待 AI 回应。</p>
                    )}
                  </div>
                </article>
              </div>
            );
          })}
        </div>

        <div
          className={`conversation-composer${dragActive ? " drag-active" : ""}`}
          onPaste={(event) => {
            const images = imageFilesFromClipboard(event.clipboardData);
            if (images.length === 0) return;
            if (!event.clipboardData.getData("text/plain")) event.preventDefault();
            addFiles(images);
          }}
          onDragEnter={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (event.currentTarget === event.target) setDragActive(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            addFiles(Array.from(event.dataTransfer.files));
          }}
        >
          <label className="sr-only" htmlFor="work-entry">
            今天的工作记录
          </label>
          <textarea
            id="work-entry"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            rows={4}
            placeholder="继续说今天做了什么，也可以上传或直接粘贴工作截图。"
          />
          <div className="attachment-upload-row">
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              multiple
              aria-label="上传图片或文件"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.zip"
              onChange={(event) => {
                addFiles(Array.from(event.target.files ?? []));
                event.target.value = "";
              }}
            />
            <button
              className="attachment-picker"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={processing}
            >
              <ImagePlus size={17} aria-hidden="true" />
              <span><strong>上传图片或文件</strong><small>支持拖入、粘贴截图；单个不超过 20 MB</small></span>
              <Paperclip size={15} aria-hidden="true" />
            </button>
          </div>
          {pendingUploads.length > 0 ? (
            <>
              <p
                className="attachment-paste-status"
                role="status"
                aria-label="附件粘贴状态"
                aria-live="polite"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                已加入 {pendingUploads.length} 个待保存附件，下方保存后会进入今天的原始记录。
              </p>
              <div className="pending-attachment-list" aria-label="待保存附件">
                {pendingUploads.map((upload) => (
                  <article key={upload.id}>
                    <span className="pending-attachment-preview">
                      {upload.previewUrl ? (
                        <Image src={upload.previewUrl} alt="" fill sizes="72px" unoptimized />
                      ) : (
                        <FileText size={19} aria-hidden="true" />
                      )}
                    </span>
                    <span><strong>{upload.file.name}</strong><small>{formatAttachmentSize(upload.file.size)}</small></span>
                    <button
                      type="button"
                      aria-label={`移除附件 ${upload.file.name}`}
                      onClick={() => {
                        releasePendingUpload(upload);
                        setPendingUploads((current) => current.filter((item) => item.id !== upload.id));
                      }}
                    ><X size={15} aria-hidden="true" /></button>
                  </article>
                ))}
              </div>
            </>
          ) : null}
          {attachmentError ? <p className="attachment-error" role="alert">{attachmentError}</p> : null}
          <div className="conversation-composer-actions">
            <p>
              {runtime.storageMode === "supabase" ? "原文会先同步保存" : "原文会先保存在本机"}
            </p>
            <button
              className="button primary"
              type="button"
              onClick={() => void handleSave()}
              disabled={processing}
            >
              {processing ? <Sparkles size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
              {busyPhase === "uploading"
                ? "正在保存附件…"
                : processing
                  ? `正在用 ${activeProvider?.name ?? "AI"} 整理…`
                  : pendingUploads.length > 0
                    ? `保存原文与 ${pendingUploads.length} 个附件`
                    : "先保存原文"}
            </button>
          </div>
        </div>

        <footer className="conversation-finish">
          <div>
            <strong>今天说完了？</strong>
            <p>未能补充的问题可以留空，AI 不会自行编造。</p>
          </div>
          <button
            className="button secondary"
            type="button"
            disabled={todayItems.length === 0 || processing}
            onClick={handleFinishDay}
          >
            这就是今天全部工作，生成日报
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </footer>
      </section>
    </div>
  );
}
