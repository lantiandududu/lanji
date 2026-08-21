"use client";

import { Check, CircleSlash2, RotateCcw, Sparkles } from "lucide-react";
import { StatusBadge } from "./status-badge";
import type { FollowupMessage, WorkItem } from "@/domain/types";

const progressLabels = {
  planned: "待开始",
  in_progress: "进行中",
  blocked: "受阻",
  completed: "已完成",
  pending_review: "待验证",
};

const confirmationLabels = {
  pending: "待确认",
  confirmed: "已确认",
  ignored: "已忽略",
};

export function WorkItemCard({
  item,
  followup,
  onConfirm,
  onIgnore,
  onRestore,
  onSkipFollowup,
}: {
  item: WorkItem;
  followup?: FollowupMessage;
  onConfirm: () => void;
  onIgnore: () => void;
  onRestore: () => void;
  onSkipFollowup: () => void;
}) {
  const confirmationTone =
    item.confirmationStatus === "confirmed"
      ? "success"
      : item.confirmationStatus === "ignored"
        ? "neutral"
        : "warning";

  return (
    <article className="work-item-card" data-testid={`work-item-${item.id}`}>
      <div className="item-heading-row">
        <div>
          <h3>{item.title}</h3>
          <span className="confidence">AI 置信度 {Math.round(item.confidence * 100)}%</span>
        </div>
        <div className="badge-row">
          <StatusBadge tone={confirmationTone}>
            {confirmationLabels[item.confirmationStatus]}
          </StatusBadge>
          <StatusBadge tone={item.progressStatus === "blocked" ? "danger" : "accent"}>
            {progressLabels[item.progressStatus]}
          </StatusBadge>
        </div>
      </div>

      <details className="item-details">
        <summary>查看拆解详情</summary>
        <dl className="item-fields">
          <div>
            <dt>动作</dt>
            <dd>{item.action}</dd>
          </div>
          <div>
            <dt>结果</dt>
            <dd>{item.result ?? "待补充"}</dd>
          </div>
          <div>
            <dt>下一步</dt>
            <dd>{item.nextStep ?? "待补充"}</dd>
          </div>
        </dl>

        <div className="item-meta">
          <span>来源 {item.rawEntryId}</span>
          {item.tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>

        {item.confirmationStatus === "confirmed" ? (
          <div className="card-actions details-actions">
            <button className="button ghost small" type="button" onClick={onIgnore}>
              <CircleSlash2 size={15} aria-hidden="true" />
              忽略
            </button>
          </div>
        ) : null}
      </details>

      {followup?.status === "pending" ? (
        <div className="followup-box">
          <div className="followup-title">
            <Sparkles size={15} aria-hidden="true" />
            只追问影响准确性的内容
          </div>
          <p>{followup.question}</p>
          <div className="inline-actions">
            <button className="text-button" type="button" onClick={onSkipFollowup}>
              跳过问题
            </button>
            <span>第 {followup.round}/2 轮</span>
          </div>
        </div>
      ) : null}

      {item.missingFields.length > 0 ? (
        <p className="missing-note">待补充：{item.missingFields.join("、")}</p>
      ) : null}

      {item.confirmationStatus !== "confirmed" ? (
        <div className="card-actions">
          {item.confirmationStatus === "ignored" ? (
            <button className="button secondary small" type="button" onClick={onRestore}>
              <RotateCcw size={15} aria-hidden="true" />
              恢复事项
            </button>
          ) : (
            <>
              <button className="button primary small" type="button" onClick={onConfirm}>
                <Check size={15} aria-hidden="true" />
                确认事项
              </button>
              <button className="button ghost small" type="button" onClick={onIgnore}>
                <CircleSlash2 size={15} aria-hidden="true" />
                忽略
              </button>
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}
