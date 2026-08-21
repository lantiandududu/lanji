import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/app-shell";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("AppShell", () => {
  it("exposes the five core product areas", () => {
    render(
      <AppShell>
        <p>页面内容</p>
      </AppShell>,
    );

    const navigation = within(screen.getByRole("navigation", { name: "主导航" }));
    for (const label of ["今日工作台", "日报", "周报", "历史", "设置"]) {
      expect(navigation.getByRole("link", { name: label })).toBeInTheDocument();
    }
  });

  it("labels the build honestly as a persistent stage one", () => {
    render(
      <AppShell>
        <p>页面内容</p>
      </AppShell>,
    );

    expect(screen.getByText("阶段 1 · 可持久化")).toBeInTheDocument();
    expect(screen.getAllByText("个人工作证据账本")).toHaveLength(2);
  });
});
