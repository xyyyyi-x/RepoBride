import {
  BookOpen,
  Boxes,
  Bot,
  Braces,
  CircleDot,
  ClipboardCheck,
  FileBarChart,
  GitPullRequest,
  GitBranch,
  FolderGit2,
  Gauge,
  Network,
  NotebookTabs,
  PlaySquare,
  Users
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const navigation: NavGroup[] = [
  {
    label: "工作台",
    items: [
      { href: "/", label: "Agent 工作台", icon: Bot, description: "对话、工具调用与仓库上下文" },
      { href: "/repos", label: "仓库管理", icon: FolderGit2, description: "连接、同步与切换仓库" }
    ]
  },
  {
    label: "研发协作",
    items: [
      { href: "/issues", label: "Issue 分析", icon: CircleDot, description: "分类、优先级与负责人建议" },
      { href: "/pull-requests", label: "PR 审查", icon: GitPullRequest, description: "变更风险与合入就绪度" },
      { href: "/ci", label: "CI 排障", icon: PlaySquare, description: "失败归因与修复建议" },
      { href: "/action-drafts", label: "操作草稿", icon: ClipboardCheck, description: "外部写操作的人工确认" }
    ]
  },
  {
    label: "知识与上下文",
    items: [
      { href: "/knowledge", label: "项目知识", icon: BookOpen, description: "文档、分段与索引状态" },
      { href: "/rag", label: "RAG 工作室", icon: Boxes, description: "检索、问答与引用证据" },
      { href: "/code-graph", label: "代码知识图谱", icon: Network, description: "符号、代码关系与 PR 快照" },
      { href: "/memory", label: "记忆与上下文", icon: NotebookTabs, description: "召回记录、记忆审核与索引健康" }
    ]
  },
  {
    label: "Agent 工程",
    items: [
      { href: "/workflow-runs", label: "工作流记录", icon: GitBranch, description: "Planner / Observer / Synthesis 轨迹" },
      { href: "/skills", label: "Skills 与 MCP", icon: Braces, description: "能力注册表与工具契约" },
      { href: "/evals", label: "Eval 评测", icon: Gauge, description: "RAGAS、硬门禁与回归对比" }
    ]
  },
  {
    label: "团队协作",
    items: [
      { href: "/workspaces", label: "团队工作区", icon: Users, description: "多仓库聚合与团队配置" },
      { href: "/reports", label: "研发报告", icon: FileBarChart, description: "周报与跨仓库汇总" }
    ]
  }
];

const routeMeta: Record<string, { group: string; title: string }> = {
  "/": { group: "工作台", title: "Agent 工作台" },
  "/repos": { group: "工作台", title: "仓库管理" },
  "/issues": { group: "研发协作", title: "Issue 分析" },
  "/pull-requests": { group: "研发协作", title: "PR 审查" },
  "/ci": { group: "研发协作", title: "CI 排障" },
  "/action-drafts": { group: "研发协作", title: "操作草稿" },
  "/knowledge": { group: "知识与上下文", title: "项目知识" },
  "/rag": { group: "知识与上下文", title: "RAG 工作室" },
  "/code-graph": { group: "知识与上下文", title: "代码知识图谱" },
  "/memory": { group: "知识与上下文", title: "记忆与上下文" },
  "/workflow-runs": { group: "Agent 工程", title: "工作流记录" },
  "/skills": { group: "Agent 工程", title: "Skills 与 MCP" },
  "/evals": { group: "Agent 工程", title: "Eval 评测" },
  "/workspaces": { group: "团队协作", title: "团队工作区" },
  "/reports": { group: "团队协作", title: "研发报告" },
  "/chat": { group: "工作台", title: "Agent 工作台" }
};

export function routeInfo(pathname: string) {
  if (pathname.startsWith("/knowledge/")) {
    return { group: "知识与上下文", title: "知识库详情" };
  }
  return routeMeta[pathname] ?? { group: "RepoBride", title: "工作台" };
}

export const flatNavigation = navigation.flatMap((group) => group.items);
