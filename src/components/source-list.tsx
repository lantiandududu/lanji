import { Link2 } from "lucide-react";
import type { WorkItem } from "@/domain/types";
import { StatusBadge } from "./status-badge";

export function SourceList({
  items,
  title = "本期事实来源",
  emptyDescription = "回到工作台完成今天的对话后即可生成报告。",
}: {
  items: WorkItem[];
  title?: string;
  emptyDescription?: string;
}) {
  return (
    <aside className="source-panel">
      <div className="section-heading">
        <div>
          <p className="section-kicker">可追溯来源</p>
          <h2>{title}</h2>
        </div>
        <span className="section-count">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <div className="empty-state compact">
          <Link2 size={23} aria-hidden="true" />
          <h3>还没有事实来源</h3>
          <p>{emptyDescription}</p>
        </div>
      ) : (
        <div className="source-stack">
          {items.map((item, index) => (
            <article className="source-card" key={item.id}>
              <div className="source-index">{String(index + 1).padStart(2, "0")}</div>
              <div>
                <div className="badge-row">
                  <StatusBadge tone="success">已纳入</StatusBadge>
                  <StatusBadge tone="accent">{item.workType ?? "未分类"}</StatusBadge>
                </div>
                <h3>{item.title}</h3>
                <p>{item.action}</p>
                {item.result ? <strong>结果：{item.result}</strong> : null}
                <code>{item.id}</code>
              </div>
            </article>
          ))}
        </div>
      )}
    </aside>
  );
}
