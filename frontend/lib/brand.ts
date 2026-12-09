export const BRAND = {
  name: "RepoBride",
  chineseName: "RepoBride",
  tagline: "AI 研发协作与代码库智能分析平台",
  englishTagline: "AI-Powered Engineering Workspace",
  description:
    "连接代码仓库、Issue、PR、CI 与项目知识，用多 Agent 协作完成代码理解、研发分析与知识检索。",
  version: "0.2.0",
  repositoryLabel: "代码仓库",
  workspaceLabel: "工作台",
} as const;

export const APP_METADATA = {
  title: {
    default: "RepoBride · AI 研发协作与代码库智能分析平台",
    template: "%s · RepoBride",
  },
  description: BRAND.description,
} as const;
