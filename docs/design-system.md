# RepoBride 设计系统

## 1. 设计方向

RepoBride 的视觉目标是「高信息密度的 AI 工程工作台」：

- 信息架构参考 Linear：克制的分组、稳定的间距、清晰的层级。
- Agent 交互参考 Cursor / Claude：对话为主体，执行过程摘要化、按需展开。
- 仓库与代码语义参考 GitHub：状态、diff、日志与工程元数据优先。
- 不使用大渐变、玻璃拟态、装饰性插画或统一的大圆角卡片。

## 2. 设计令牌

颜色通过 CSS Variables 定义，Tailwind 通过 RGB 通道引用，支持 `bg-brand/10`、`border-danger/25` 等透明度写法。

| Token | 浅色 | 深色 | 用途 |
| --- | --- | --- | --- |
| `--canvas` | `#f6f7f9` | `#090a0e` | 应用背景 |
| `--surface` | `#ffffff` | `#101217` | 卡片、侧栏、工具栏 |
| `--raised` | `#ffffff` | `#15171e` | 抬升表面 |
| `--sunken` | `#f4f5f7` | `#0d0f14` | 次级容器、代码、输入底 |
| `--foreground` | `#111827` | `#e7e9f0` | 主文字 |
| `--muted` | `#646d7c` | `#a5acba` | 次要文字 |
| `--faint` | `#949caa` | `#767e8e` | 辅助文字、占位 |
| `--border` | `#e2e5eb` | `#262a36` | 默认边框 |
| `--border-strong` | `#cdd2dc` | `#3a3f4e` | 强调边框 |
| `--brand` | `#4f46e5` | `#818cf8` | 品牌主色 |
| `--success` | `#059669` | `#34d399` | 成功 |
| `--warning` | `#b45309` | `#fbbf24` | 警告 |
| `--danger` | `#dc2626` | `#f87171` | 错误/失败 |
| `--info` | `#0284c7` | `#38bdf8` | 运行中/信息 |

衍生：`--brand-50/100/200/700`；diff 使用 `--diff-add` / `--diff-del`。

## 3. 字体与字号

- 字体：Inter → 系统 UI → PingFang SC / Microsoft YaHei；代码使用 JetBrains Mono / SFMono / Consolas。
- 基础字号 13px，正文行高 20px；页面标题 18–22px；辅助文字 10–11px。
- 数字使用 `tabular-nums`，日志与 diff 使用等宽字体。

## 4. 间距、圆角、阴影

- 间距节奏：4 / 8 / 12 / 16 / 20 / 24 / 28。
- 圆角：控件 6px，卡片/面板 8px，大弹层 10–12px。
- 普通卡片使用 1px 边框与极轻 `shadow-card`；浮层与抽屉使用 `shadow-pop`。

## 5. 组件

`frontend/components/ui/index.tsx`：

- 按钮：`Button`（primary / secondary / ghost / danger / subtle）、`IconButton`
- 状态：`Badge`、`StatusDot`
- 结构：`PageHeader`、`PageBody`、`Panel`、`SectionHeader`、`StatTile`
- 状态页：`EmptyState`、`LoadingState`、`ErrorState`、`InlineNotice`、`Skeleton`
- 表单：`Field`、`Label`、`Input`、`TextArea`、`Select`、`Checkbox`
- 导航：`Tabs`、`Segmented`
- 浮层：`Modal`、`Drawer`（Portal + Esc + body scroll lock）
- 内容：`Markdown`（含代码复制）、`CodeBlock`、`ScoreBar`、`MetaRow`

领域组件：

- `components/domain/diff-view.tsx`：解析 hunk，新增/删除/上下文行，横向滚动与行号。
- `components/domain/analysis.tsx`：`AnalysisTrace`、`BulletSection`、`ConfidenceBadge`。
- `components/brand/logo.tsx`：RepoBride 图形与组合标识。

## 6. 布局

```text
┌──────────────────────────────────────────────────────────────┐
│ 左侧导航 236px（可折叠 60px） │ 顶部工具栏 56px               │
│                                ├──────────────────────────────┤
│                                │ 主内容区（按业务布局）        │
└──────────────────────────────────────────────────────────────┘
```

- 全局侧栏按「工作台 / 研发协作 / 知识与上下文 / Agent 工程 / 团队协作」分组。
- Agent 工作台采用「会话栏 236px + 对话主区 + 右侧上下文 368px」。
- 右侧上下文在 1360px 以下隐藏，通过抽屉打开；会话栏在 1024px 以下进入抽屉。

## 7. 深浅色主题

- `ThemeProvider` 读取 `localStorage['repobride.theme']`，否则跟随系统。
- `layout.tsx` 在首屏前注入阻塞脚本，避免主题闪烁。
- 所有设计令牌、Markdown、diff、日志与滚动条均随主题切换。

## 8. 交互规范

- 工具调用默认折叠为一行摘要，可打开右侧执行详情。
- Agent 回答使用流式 caret，停止按钮在同一位置切换。
- 破坏性操作使用确认对话框，文案明确「只删除本地数据，不删除远程仓库」。
- 加载、空、错误、降级四类状态必须显式呈现。
- 图标按钮提供 `title` / `aria-label`；主要交互支持键盘 Enter / Esc。
