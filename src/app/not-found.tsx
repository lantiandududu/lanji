import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="route-error">
      <span className="section-kicker">404</span>
      <h1>这里没有工作记录</h1>
      <p>页面地址可能已变更，返回今日工作台继续记录。</p>
      <Link className="button primary" href="/">返回今日工作台</Link>
    </div>
  );
}
