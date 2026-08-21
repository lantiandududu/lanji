"use client";

import {
  CheckCircle2,
  Clipboard,
  FileWarning,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { useDemo } from "@/domain/stage1-store";

export function ReportEditor({
  reportId,
  factContent,
  briefingContent,
  sourceItemIds,
  warnings,
  unconfirmedCount = 0,
}: {
  reportId: string;
  factContent: string;
  briefingContent: string;
  sourceItemIds: string[];
  warnings: string[];
  unconfirmedCount?: number;
}) {
  const { notice, saveReportVersion, confirmReport } = useDemo();
  const isDaily = reportId.startsWith("daily-");
  const [mode, setMode] = useState<"fact" | "briefing">(
    isDaily ? "briefing" : "fact",
  );
  const [factDraft, setFactDraft] = useState(factContent);
  const [briefingDraft, setBriefingDraft] = useState(briefingContent);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const activeContent = mode === "fact" ? factDraft : briefingDraft;

  function updateActiveContent(value: string) {
    if (mode === "fact") {
      setFactDraft(value);
    } else {
      setBriefingDraft(value);
    }
  }

  async function copyText() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("clipboard unavailable");
      }
      await navigator.clipboard.writeText(activeContent);
      setCopyNotice("已复制纯文本。发送仍由你决定。");
    } catch {
      setCopyNotice("复制失败，正文仍保留在编辑区，请手动选择复制。");
    }
  }

  function confirmCurrentDraft() {
    saveReportVersion(reportId, factDraft, briefingDraft, sourceItemIds);
    confirmReport(reportId);
  }

  return (
    <section className="report-editor-card">
      <div className="report-toolbar">
        <div className="segmented-control" aria-label="报告版本">
          <button
            type="button"
            className={mode === "fact" ? "active" : ""}
            onClick={() => setMode("fact")}
          >
            {isDaily ? "核对版" : "事实版"}
          </button>
          <button
            type="button"
            className={mode === "briefing" ? "active" : ""}
            onClick={() => setMode("briefing")}
          >
            {isDaily ? "提交版" : "汇报版"}
          </button>
        </div>
        <span className="autosave-label">编辑不会覆盖旧版本</span>
      </div>

      {unconfirmedCount > 0 ? (
        <div className="report-warning strong">
          <FileWarning size={17} aria-hidden="true" />
          <div>
            <strong>本期还有 {unconfirmedCount} 条记录尚未结束对话</strong>
            <p>回到工作台说完今天的内容后，它们会一起进入日报。</p>
          </div>
        </div>
      ) : null}

      {warnings.length > 0 ? (
        <div className="report-warning">
          <ShieldCheck size={17} aria-hidden="true" />
          <div>
            <strong>事实边界检查</strong>
            <ul>
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <label className="editor-label" htmlFor={`report-content-${reportId}`}>
        {mode === "fact"
          ? isDaily ? "核对版正文" : "事实版正文"
          : isDaily ? "提交版正文" : "汇报版正文"}
        <span>
          {mode === "fact"
            ? "用于核对是否遗漏或失真"
            : isDaily
              ? "已按团队日报结构排版，可复制提交"
              : "优化结构与措辞，不改变事实强度"}
        </span>
      </label>
      <textarea
        id={`report-content-${reportId}`}
        aria-label="报告正文"
        className="report-textarea"
        value={activeContent}
        onChange={(event) => updateActiveContent(event.target.value)}
        rows={18}
      />

      <div className="source-map">
        <strong>来源映射</strong>
        <div>
          {sourceItemIds.length > 0 ? (
            sourceItemIds.map((id) => <code key={id}>{id}</code>)
          ) : (
            <span>暂无事实来源</span>
          )}
        </div>
      </div>

      {notice || copyNotice ? (
        <div
          className={`notice ${notice?.type ?? "info"} report-notice`}
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{copyNotice ?? notice?.message}</span>
        </div>
      ) : null}

      <div className="editor-actions">
        <button
          className="button secondary"
          type="button"
          disabled={sourceItemIds.length === 0}
          onClick={() =>
            saveReportVersion(reportId, factDraft, briefingDraft, sourceItemIds)
          }
        >
          <Save size={16} aria-hidden="true" />
          保存草稿
        </button>
        <button
          className="button primary"
          type="button"
          disabled={sourceItemIds.length === 0}
          onClick={confirmCurrentDraft}
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          确认最终稿
        </button>
        <button
          className="button ghost"
          type="button"
          disabled={!activeContent}
          onClick={copyText}
        >
          <Clipboard size={16} aria-hidden="true" />
          复制纯文本
        </button>
      </div>
    </section>
  );
}
