export interface ReportProfile {
  chineseName: string;
  englishName: string;
  dailyTemplate: string;
}

export const REPORT_PROFILE_KEY = "lanji:report-profile:v1";

export const DEFAULT_DAILY_REPORT_TEMPLATE = `日报（{date}）{signature}

今日核心：{core}。

一、今日完成

{completed}

二、明日计划

{plans}`;

export const DAILY_REPORT_TEMPLATE_FIELDS = [
  { token: "{date}", label: "日期" },
  { token: "{signature}", label: "署名（含分隔符）" },
  { token: "{core}", label: "今日核心" },
  { token: "{completed}", label: "今日完成" },
  { token: "{plans}", label: "明日计划" },
] as const;

export const DEFAULT_REPORT_PROFILE: ReportProfile = {
  chineseName: process.env.NEXT_PUBLIC_LANJI_REPORT_CHINESE_NAME?.trim() ?? "",
  englishName: process.env.NEXT_PUBLIC_LANJI_REPORT_ENGLISH_NAME?.trim() ?? "",
  dailyTemplate: DEFAULT_DAILY_REPORT_TEMPLATE,
};

export function missingRequiredTemplateFields(template: string): string[] {
  return ["{core}", "{completed}", "{plans}"].filter(
    (token) => !template.includes(token),
  );
}

export function parseReportProfile(value: string | null): ReportProfile | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("chineseName" in parsed) ||
      !("englishName" in parsed) ||
      typeof parsed.chineseName !== "string" ||
      typeof parsed.englishName !== "string"
    ) {
      return null;
    }

    const dailyTemplate =
      "dailyTemplate" in parsed && typeof parsed.dailyTemplate === "string"
        ? parsed.dailyTemplate.trim()
        : DEFAULT_DAILY_REPORT_TEMPLATE;
    if (!dailyTemplate || missingRequiredTemplateFields(dailyTemplate).length > 0) {
      return null;
    }

    return {
      chineseName: parsed.chineseName.trim(),
      englishName: parsed.englishName.trim(),
      dailyTemplate,
    };
  } catch {
    return null;
  }
}
