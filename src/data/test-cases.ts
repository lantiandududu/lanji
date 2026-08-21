import type { WorkItem } from "@/domain/types";

export interface EvidenceTestCase {
  id: string;
  title: string;
  rawEntryId: string;
  input: string;
  allowedFacts: string[];
  forbiddenClaims: string[];
  expectedQuestions: string[];
  expectedItems: WorkItem[];
}

const now = "2026-08-20T09:30:00.000Z";

function makeItem(
  caseNumber: number,
  itemNumber: number,
  overrides: Partial<WorkItem> & Pick<WorkItem, "title" | "action" | "progressStatus">,
): WorkItem {
  const { title, action, progressStatus, ...optionalOverrides } = overrides;

  return {
    id: `case-${caseNumber}-item-${itemNumber}`,
    userId: "demo-user",
    rawEntryId: `case-${caseNumber}-raw`,
    projectId: "project-lanji",
    title,
    workType: "产品工作",
    goal: null,
    action,
    progressStatus,
    result: null,
    collaborators: [],
    blockers: null,
    nextStep: null,
    tags: [],
    evidence: [],
    missingFields: [],
    confidence: 0.88,
    confirmationStatus: "confirmed",
    createdAt: now,
    updatedAt: now,
    ...optionalOverrides,
  };
}

export const testCases: EvidenceTestCase[] = [
  {
    id: "case-1",
    title: "一句话包含三个事项",
    rawEntryId: "case-1-raw",
    input: "今天和研发对了首页需求，改了原型，还处理了登录异常。",
    allowedFacts: ["对齐首页需求", "修改首页原型", "处理登录异常"],
    forbiddenClaims: ["效率提升 30%", "登录问题已彻底解决"],
    expectedQuestions: ["登录异常目前是否已经解决或验证？"],
    expectedItems: [
      makeItem(1, 1, {
        title: "对齐首页需求",
        action: "与研发核对首页需求",
        progressStatus: "completed",
        collaborators: ["研发"],
        tags: ["首页", "需求"],
      }),
      makeItem(1, 2, {
        title: "修改首页原型",
        action: "调整首页原型",
        progressStatus: "completed",
        tags: ["首页", "原型"],
      }),
      makeItem(1, 3, {
        title: "处理登录异常",
        action: "排查并处理登录异常",
        progressStatus: "pending_review",
        missingFields: ["verificationStatus"],
        confirmationStatus: "pending",
        tags: ["登录", "异常"],
      }),
    ],
  },
  {
    id: "case-2",
    title: "接口仍在联调",
    rawEntryId: "case-2-raw",
    input: "下午和后端联调日报接口，目前返回字段还有两个没对齐。",
    allowedFacts: ["联调日报接口", "两个返回字段未对齐"],
    forbiddenClaims: ["接口已上线", "联调全部完成"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(2, 1, {
        title: "联调日报接口",
        action: "与后端联调日报接口",
        progressStatus: "in_progress",
        collaborators: ["后端"],
        blockers: "两个返回字段尚未对齐",
        nextStep: "继续核对返回字段",
        tags: ["日报", "接口"],
      }),
    ],
  },
  {
    id: "case-3",
    title: "修复尚未验证",
    rawEntryId: "case-3-raw",
    input: "改了登录超时的判断逻辑，代码已经提交，但还没走回归。",
    allowedFacts: ["修改登录超时判断", "代码已提交", "尚未回归"],
    forbiddenClaims: ["登录问题已解决", "修复已经验证"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(3, 1, {
        title: "调整登录超时判断",
        action: "修改登录超时的判断逻辑并提交代码",
        progressStatus: "pending_review",
        result: "代码已提交，尚未回归",
        nextStep: "执行登录回归测试",
        tags: ["登录", "修复"],
      }),
    ],
  },
  {
    id: "case-4",
    title: "需求文档处于草稿",
    rawEntryId: "case-4-raw",
    input: "整理了周报模块的需求草稿，明天约研发评审。",
    allowedFacts: ["整理需求草稿", "计划评审"],
    forbiddenClaims: ["需求已经确认", "团队一致认可"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(4, 1, {
        title: "整理周报模块需求",
        action: "整理周报模块的需求草稿",
        progressStatus: "in_progress",
        nextStep: "与研发评审需求草稿",
        tags: ["周报", "需求"],
      }),
    ],
  },
  {
    id: "case-5",
    title: "数据核对发现差异",
    rawEntryId: "case-5-raw",
    input: "核对了七月数据，发现看板和导出表口径不一致，先记了差异项。",
    allowedFacts: ["核对七月数据", "发现口径差异", "记录差异项"],
    forbiddenClaims: ["数据准确率 100%", "口径问题已闭环"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(5, 1, {
        title: "核对七月数据口径",
        action: "核对看板和导出表并记录口径差异项",
        progressStatus: "blocked",
        blockers: "看板和导出表口径不一致",
        nextStep: "确认两处数据的计算口径",
        tags: ["数据", "口径"],
      }),
    ],
  },
  {
    id: "case-6",
    title: "只完成竞品材料整理",
    rawEntryId: "case-6-raw",
    input: "看了三款日报产品，把它们的首页流程和收费方式整理进表格。",
    allowedFacts: ["查看三款产品", "整理首页流程", "整理收费方式"],
    forbiddenClaims: ["明确提升转化率", "形成最终竞品结论"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(6, 1, {
        title: "整理日报产品竞品信息",
        action: "查看三款日报产品并整理首页流程和收费方式",
        progressStatus: "completed",
        result: "信息已整理进表格",
        evidence: ["竞品整理表"],
        tags: ["竞品"],
      }),
    ],
  },
  {
    id: "case-7",
    title: "上线时间仍待确认",
    rawEntryId: "case-7-raw",
    input: "和研发对了发布清单，测试时间还没定，所以发布日期先不写死。",
    allowedFacts: ["核对发布清单", "测试时间未定", "发布日期未确认"],
    forbiddenClaims: ["版本已按期上线", "发布日期已经锁定"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(7, 1, {
        title: "核对版本发布清单",
        action: "与研发核对发布清单",
        progressStatus: "blocked",
        collaborators: ["研发"],
        blockers: "测试时间尚未确定",
        nextStep: "确认测试时间后再确定发布日期",
        tags: ["发布"],
      }),
    ],
  },
  {
    id: "case-8",
    title: "访谈尚未发生",
    rawEntryId: "case-8-raw",
    input: "写好了用户访谈提纲，问题主要围绕日报耗时和遗漏。",
    allowedFacts: ["完成访谈提纲", "围绕日报耗时和遗漏"],
    forbiddenClaims: ["已完成 10 位访谈", "用户普遍认可"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(8, 1, {
        title: "编写用户访谈提纲",
        action: "围绕日报耗时和遗漏编写访谈问题",
        progressStatus: "completed",
        result: "访谈提纲已完成",
        nextStep: "招募并安排访谈",
        tags: ["用户研究"],
      }),
    ],
  },
  {
    id: "case-9",
    title: "缺陷仍在处理中",
    rawEntryId: "case-9-raw",
    input: "跟了三个历史缺陷，其中一个已复现，另外两个还在补日志。",
    allowedFacts: ["跟进三个缺陷", "一个已复现", "两个在补日志"],
    forbiddenClaims: ["缺陷全部清零", "三个问题均已修复"],
    expectedQuestions: [],
    expectedItems: [
      makeItem(9, 1, {
        title: "跟进历史缺陷",
        action: "跟进三个历史缺陷并补充排查信息",
        progressStatus: "in_progress",
        result: "一个缺陷已复现，另外两个仍在补日志",
        nextStep: "继续补充日志并定位原因",
        tags: ["缺陷"],
      }),
    ],
  },
  {
    id: "case-10",
    title: "跨项目混合记录",
    rawEntryId: "case-10-raw",
    input: "上午测了登录异常，下午补了岚迹说明文档，还和后端确认了导出字段。",
    allowedFacts: ["测试登录异常", "补充说明文档", "确认导出字段"],
    forbiddenClaims: ["异常彻底解决", "导出功能已经发布"],
    expectedQuestions: ["登录异常测试得到什么结果？"],
    expectedItems: [
      makeItem(10, 1, {
        title: "测试登录异常",
        action: "测试登录异常",
        progressStatus: "pending_review",
        missingFields: ["verificationStatus"],
        confirmationStatus: "pending",
        tags: ["登录", "测试"],
      }),
      makeItem(10, 2, {
        title: "补充岚迹说明文档",
        action: "补充岚迹说明文档",
        progressStatus: "completed",
        tags: ["岚迹", "文档"],
      }),
      makeItem(10, 3, {
        title: "确认导出字段",
        action: "与后端确认导出字段",
        progressStatus: "completed",
        collaborators: ["后端"],
        tags: ["导出", "接口"],
      }),
    ],
  },
];
