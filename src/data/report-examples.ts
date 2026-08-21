import { createDailyReport } from "@/domain/reporting";
import { testCases } from "./test-cases";

const exampleItems = testCases[0].expectedItems;

export const dailyReportExample = createDailyReport(exampleItems);

export const weeklyReportExample = {
  factContent: `本周目标与关键进展
- 岚迹：首页需求范围已与研发核对，首页原型已完成一轮调整。
- 登录异常已进入排查，当前验证结果待补充。

本周完成及实际产出
- 完成首页需求核对与原型修改。

未完成事项与原因
- 登录异常尚未确认是否解决，未作为已完成结果写入。

问题、风险及所需支持
- 需要补充登录异常的验证结果。

下周计划
- 跟进首页开发进度并完成登录异常验证。`,
  briefingContent: `围绕岚迹首页首版，完成需求核对与原型调整；登录异常仍在排查，待验证后再确认结果。下周继续跟进首页开发并完成异常验证。`,
  sourceItemIds: ["case-1-item-1", "case-1-item-2"],
};
