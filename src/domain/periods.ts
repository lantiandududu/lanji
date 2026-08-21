const dateKeyPattern = /^\d{4}-\d{2}-\d{2}$/;

export function localDateKey(date = new Date()): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 10);
}

export function parseDateKey(dateKey: string): Date {
  if (!dateKeyPattern.test(dateKey)) throw new Error(`Invalid date key: ${dateKey}`);
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function addDays(dateKey: string, amount: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + amount);
  return localDateKey(date);
}

export function getWeekPeriod(dateKey: string): { start: string; end: string } {
  const date = parseDateKey(dateKey);
  const day = date.getDay();
  const daysFromMonday = day === 0 ? 6 : day - 1;
  const start = addDays(dateKey, -daysFromMonday);
  return { start, end: addDays(start, 6) };
}

export function dailyReportId(dateKey: string): string {
  return `daily-${dateKey}`;
}

export function weeklyReportId(periodStart: string): string {
  return `weekly-${periodStart}`;
}

export function formatChineseDate(dateKey: string, includeWeekday = false): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...(includeWeekday ? { weekday: "long" } : {}),
  }).format(parseDateKey(dateKey));
}

export function formatChineseShortDate(dateKey: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
  }).format(parseDateKey(dateKey));
}

export function isDateInPeriod(dateKey: string, start: string, end: string): boolean {
  return dateKey >= start && dateKey <= end;
}

export function reportPeriodFromId(reportId: string): {
  reportType: "daily" | "weekly";
  periodStart: string;
  periodEnd: string;
} | null {
  const dailyMatch = reportId.match(/^daily-(\d{4}-\d{2}-\d{2})$/);
  if (dailyMatch) {
    return {
      reportType: "daily",
      periodStart: dailyMatch[1],
      periodEnd: dailyMatch[1],
    };
  }

  const weeklyMatch = reportId.match(/^weekly-(\d{4}-\d{2}-\d{2})$/);
  if (weeklyMatch) {
    const period = getWeekPeriod(weeklyMatch[1]);
    return {
      reportType: "weekly",
      periodStart: period.start,
      periodEnd: period.end,
    };
  }

  return null;
}
