"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="route-error">
      <AlertTriangle size={30} aria-hidden="true" />
      <h1>页面暂时无法显示</h1>
      <p>已保存的原始记录不会因此被自动发送或删除。你可以安全重试。</p>
      <button className="button primary" type="button" onClick={reset}>
        <RotateCcw size={16} aria-hidden="true" />
        重试
      </button>
    </div>
  );
}
