import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

function readProjectFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

describe("product deliverables", () => {
  it("publishes a closed JSON Schema with traceability and confirmation fields", () => {
    const schema = JSON.parse(
      readProjectFile("docs/product/work-item.schema.json"),
    ) as {
      additionalProperties: boolean;
      required: string[];
      properties: Record<string, { enum?: string[]; type?: string | string[] }>;
    };

    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(
      expect.arrayContaining([
        "id",
        "rawEntryId",
        "title",
        "action",
        "progressStatus",
        "confirmationStatus",
      ]),
    );
    expect(schema.properties.confirmationStatus.enum).toEqual([
      "pending",
      "confirmed",
      "ignored",
    ]);
    expect(schema.properties.confidence.type).toBe("number");
  });

  it("documents both report versions, source mapping and forbidden claims", () => {
    const examples = readProjectFile("docs/product/report-examples.md");
    expect(examples).toContain("## 日报事实版");
    expect(examples).toContain("## 日报汇报版");
    expect(examples).toContain("## 周报样例");
    expect(examples).toContain("来源事项 ID");
    expect(examples).toContain("禁止写入");
  });

  it("documents all ten evidence-boundary scenarios", () => {
    const scenarios = readProjectFile("docs/product/test-scenarios.md");
    for (let index = 1; index <= 10; index += 1) {
      expect(scenarios).toContain(`### ${index}.`);
    }
  });

  it("explains how to run stage one and its safe fallbacks", () => {
    const readme = readProjectFile("README.md");
    const setup = readProjectFile("docs/setup-stage1.md");
    expect(readme).toContain("npm run dev");
    expect(readme).toContain("npm run test:run");
    expect(readme).toContain("阶段 1 运行模式");
    expect(readme).toContain("浏览器 `localStorage` 持久化");
    expect(readme).toContain("不会伪造回复或工作事实");
    expect(readme).toContain("关闭浏览器或重启 Mac 都会自动恢复");
    expect(setup).toContain("AI 模型中心");
    expect(setup).toContain("macOS 钥匙串");
    expect(setup).toContain("不会写入 `localStorage`");
    expect(setup).toContain("Supabase Auth 和迁移中的 RLS");
  });

  it("ships a local macOS wrapper with a documented, executable installer", () => {
    const readme = readProjectFile("README.md");
    const appSource = readProjectFile("macos/LanjiApp.swift");
    const buildScript = readProjectFile("scripts/build-mac-app.sh");
    const installScript = readProjectFile("scripts/install-mac-app.sh");

    expect(readme).toContain("npm run mac:install");
    expect(readme).toContain("~/Applications/岚迹.app");
    expect(appSource).toContain("WKWebView");
    expect(appSource).toContain("http://127.0.0.1:3000/");
    expect(appSource).toContain("top.lantian.lanji.local");
    expect(appSource).toContain("applicationShouldHandleReopen");
    expect(appSource).toContain("isReleasedWhenClosed = false");
    expect(appSource).toContain("lastSuccessfulLoad");
    expect(appSource).toContain("application.delegate = delegate");
    expect(buildScript).toContain("codesign");
    expect(buildScript).toContain("AppIcon.icns");
    expect(buildScript).toContain("public/lanji-mark.svg");
    expect(readProjectFile("public/lanji-mark.svg")).toContain(">迹</text>");
    expect(installScript).toContain("岚迹.app");
    expect(installScript).toContain("pkill -TERM");
    expect(installScript).toContain("open -n");
    expect(statSync(resolve(process.cwd(), "scripts/build-mac-app.sh")).mode & 0o111).not.toBe(0);
    expect(statSync(resolve(process.cwd(), "scripts/install-mac-app.sh")).mode & 0o111).not.toBe(0);
  });
});
