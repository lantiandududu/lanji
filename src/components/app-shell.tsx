"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const navigation = [
  { href: "/", label: "今日工作台" },
  { href: "/daily", label: "日报" },
  { href: "/weekly", label: "周报" },
  { href: "/history", label: "历史" },
  { href: "/settings", label: "设置" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <Image className="brand-mark" src="/lanji-mark.svg" width={18} height={18} alt="" />
          <div>
            <p className="brand-name">岚迹</p>
            <p className="brand-tagline">个人工作证据账本</p>
          </div>
        </div>

        <nav className="main-nav" aria-label="主导航">
          {navigation.map(({ href, label }) => {
            const active = href === "/" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                className={`nav-link${active ? " active" : ""}`}
                href={href}
                key={href}
                aria-current={active ? "page" : undefined}
              >
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <span className="prototype-badge">阶段 1 · 可持久化</span>
          <p>完整保存工作对话，可从长期历史生成月报、年报与功绩总结。</p>
        </div>
      </aside>

      <header className="mobile-header">
        <div className="brand-block compact">
          <Image className="brand-mark" src="/lanji-mark.svg" width={18} height={18} alt="" />
          <div>
            <p className="brand-name">岚迹</p>
            <p className="brand-tagline">个人工作证据账本</p>
          </div>
        </div>
        <span className="prototype-badge">阶段 1</span>
      </header>

      <nav className="mobile-nav" aria-label="移动端主导航">
        {navigation.map(({ href, label }) => {
          const active = href === "/" ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              className={`mobile-nav-link${active ? " active" : ""}`}
              href={href}
              key={href}
              aria-current={active ? "page" : undefined}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      <main className="main-content">{children}</main>
    </div>
  );
}
