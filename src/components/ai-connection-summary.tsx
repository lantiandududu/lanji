import { CheckCircle2, KeyRound, LoaderCircle, Unplug } from "lucide-react";
import type { RuntimeState } from "@/domain/stage1-store";

const maskedCredential = "•••• •••• •••• ••••";

export function AiConnectionSummary({
  mode,
  providerName,
  model,
  credentialStore,
}: {
  mode: RuntimeState["aiMode"];
  providerName: string;
  model: string;
  credentialStore: string;
}) {
  if (mode === "checking") {
    return (
      <aside className="ai-connection-summary checking" aria-label="正在恢复 AI 连接">
        <div className="ai-connection-heading">
          <LoaderCircle size={16} aria-hidden="true" />
          <div>
            <span>正在恢复连接</span>
            <strong>{providerName} · {model}</strong>
          </div>
        </div>
        <small>正在检查 {credentialStore}</small>
      </aside>
    );
  }

  if (mode === "unconfigured") {
    return (
      <aside className="ai-connection-summary unconfigured" aria-label="AI 尚未连接">
        <div className="ai-connection-heading">
          <Unplug size={16} aria-hidden="true" />
          <div>
            <span>AI 尚未连接</span>
            <strong>请前往设置接入模型</strong>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className="ai-connection-summary connected"
      aria-label={`AI 已连接：${providerName}，模型 ${model}，API Key 已安全保存`}
    >
      <div className="ai-connection-heading">
        <CheckCircle2 size={16} aria-hidden="true" />
        <div>
          <span>AI 已连接</span>
          <strong>{providerName} · {model}</strong>
        </div>
      </div>
      <div className="ai-credential-row">
        <KeyRound size={13} aria-hidden="true" />
        <span>API Key</span>
        <code aria-hidden="true">{maskedCredential}</code>
        <span className="sr-only">API Key 已安全保存</span>
      </div>
      <small>安全保存在 {credentialStore}</small>
    </aside>
  );
}
