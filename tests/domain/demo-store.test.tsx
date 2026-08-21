import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  DemoProvider,
  emptyDemoState,
  useDemo,
} from "@/domain/stage1-store";
import type { RawEntry } from "@/domain/types";
import { demoFixtureState } from "../fixtures/demo-state";

function StoreProbe() {
  const {
    rawEntries,
    workItems,
    followups,
    notice,
    saveRawEntry,
    processEntry,
    confirmItem,
    ignoreItem,
    skipFollowup,
  } = useDemo();
  const [saved, setSaved] = useState<RawEntry | null>(null);

  return (
    <div>
      <span data-testid="raw-count">{rawEntries.length}</span>
      <span data-testid="item-count">{workItems.length}</span>
      <span data-testid="confirmed-count">
        {workItems.filter((item) => item.confirmationStatus === "confirmed").length}
      </span>
      <span data-testid="ignored-count">
        {workItems.filter((item) => item.confirmationStatus === "ignored").length}
      </span>
      <span data-testid="followup-status">{followups[0]?.status ?? "none"}</span>
      <span data-testid="notice">{notice?.message ?? ""}</span>
      <button type="button" onClick={() => setSaved(saveRawEntry("   "))}>
        保存空白
      </button>
      <button
        type="button"
        onClick={() =>
          setSaved(
            saveRawEntry("今天和研发对了首页需求，改了原型，还处理了登录异常。"),
          )
        }
      >
        保存有效原文
      </button>
      <button type="button" onClick={() => saved && processEntry(saved)}>
        整理原文
      </button>
      <button type="button" onClick={() => confirmItem("case-1-item-3")}>
        确认登录事项
      </button>
      <button type="button" onClick={() => ignoreItem("case-1-item-3")}>
        忽略登录事项
      </button>
      <button type="button" onClick={() => skipFollowup("followup-login-1")}>
        跳过追问
      </button>
    </div>
  );
}

describe("DemoProvider", () => {
  it("rejects blank input without creating a raw entry", () => {
    render(
      <DemoProvider initialState={emptyDemoState}>
        <StoreProbe />
      </DemoProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "保存空白" }));
    expect(screen.getByTestId("raw-count")).toHaveTextContent("0");
    expect(screen.getByTestId("notice")).toHaveTextContent(
      "先写下今天做过的事情。",
    );
  });

  it("saves the raw fact before creating structured items", () => {
    render(
      <DemoProvider initialState={emptyDemoState}>
        <StoreProbe />
      </DemoProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "保存有效原文" }));
    expect(screen.getByTestId("raw-count")).toHaveTextContent("1");
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
    expect(screen.getByTestId("notice")).toHaveTextContent("原文已保存");

    fireEvent.click(screen.getByRole("button", { name: "整理原文" }));
    expect(screen.getByTestId("item-count")).toHaveTextContent("3");
    expect(screen.getByTestId("notice")).toHaveTextContent("已完成整理，并提出 1 个需要补充的问题");
  });

  it("updates only the targeted item and supports skipping a follow-up", () => {
    render(
      <DemoProvider initialState={demoFixtureState}>
        <StoreProbe />
      </DemoProvider>,
    );

    expect(screen.getByTestId("confirmed-count")).toHaveTextContent("3");
    fireEvent.click(screen.getByRole("button", { name: "忽略登录事项" }));
    expect(screen.getByTestId("ignored-count")).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: "确认登录事项" }));
    expect(screen.getByTestId("ignored-count")).toHaveTextContent("0");

    fireEvent.click(screen.getByRole("button", { name: "跳过追问" }));
    expect(screen.getByTestId("followup-status")).toHaveTextContent("skipped");
  });
});
