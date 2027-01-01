# 多 Agent 协作看板 V10 · 蓝色科技控制台（设计提案）

 > 状态：已实施；基线：V9.1（仅观测，无假介入入口，整棵需求树筛选、树内节点不筛选）。
> 配套原型：`agent-team/design/collab-board-v10.html`（自包含、无外部依赖、默认浅蓝主题、可切深蓝）。

## 1. 这版解决什么

V9 功能与信息密度已基本到位，但视觉仍偏「工具表单」。V10 用成熟控制台组件语言重构为「蓝色科技控制台」：
1. 浅色主线改为蓝白体系（不是灰白+琥珀），深色配套为深海军蓝+电光青。
2. 引入组件化语法：Command Bar、Segmented Control、Metric Card、Status Pill、Progress、Sheet、Data List、Tabs。
3. 强化前沿感而不牺牲信息密度：细蓝网格、蓝色焦点环、 crisp 边框、克制的 hover 与微动效。
 4. 严格保留 V9 已定功能语义：不出现无法执行的介入入口，任务筛选只针对整个需求树，树内节点不筛选。

## 2. 组件清单与借鉴来源

| 组件 | 用途 | 借鉴来源 |
|---|---|---|
| Command Bar | 顶栏：Logo、标题、LIVE、时间、动效/主题/发起流水线 | Linear / Vercel 顶栏；shadcn/ui Button |
| Segmented Control | 任务筛选（仅进行中/仅已完成/显示全部）、三列/依赖图 | Radix UI ToggleGroup；shadcn/ui Tabs |
| Metric Card | Tokens In/Out、预估成本、回放/对比 | shadcn/ui Card；Vercel Dashboard 指标卡 |
| Status Pill | 正常/停滞/未正常结束/未上场，统一状态语义 | shadcn/ui Badge |
| Agent Card | 等高两段卡片：角色头 + 遥测详情 | shadcn/ui Card + Progress；Linear Issue Card 信息密度 |
| Sheet / Drawer | Agent 详情抽屉、发起流水线弹窗、快照对比 | Radix UI Dialog；shadcn/ui Sheet |
| Data List | 任务三列与倒序列表 | shadcn/ui Table 轻量版 |

说明：只借鉴组件结构与交互语义，不引入第三方 npm 包或 CDN；实现可用 DSH 自带 primitives 或自绘等价组件。

## 3. 蓝色 token 表

### 3.1 浅色（默认）

| Token | 值 | 用途 |
|---|---|---|
| `--cb-bg` | `#f4f8ff` | 页面底（浅蓝） |
| `--cb-surface` | `#ffffff` | 卡片/区块底色 |
| `--cb-surface-2` | `#eaf1ff` | 次级面板、表格头、卡片头 |
| `--cb-surface-3` | `#dbe7ff` | hover / 选中底 |
| `--cb-border` | `#cddcf7` | 主边框 |
| `--cb-border-strong` | `#93b4f0` | hover / 强调边框 |
| `--cb-primary` | `#2563eb` | 主蓝（按钮、焦点、当前阶段） |
| `--cb-cyan` | `#0ea5e9` | 数据流、趋势线 |
| `--cb-text` | `#0f172a` | 主文字 |
| `--cb-text-2` | `#475569` | 次级文字 |
| `--cb-text-3` | `#64748b` | 三级文字 |
| `--cb-green` | `#16a34a` | 正常 |
| `--cb-yellow` | `#d97706` | 停滞 |
| `--cb-red` | `#dc2626` | 未正常结束 |

### 3.2 深色

| Token | 值 | 用途 |
|---|---|---|
| `--cb-bg` | `#070b14` | 深海军蓝底 |
| `--cb-surface` | `#0d1424` | 区块底 |
| `--cb-surface-2` | `#142038` | 次级面板 |
| `--cb-surface-3` | `#1c2c4a` | hover / 选中 |
| `--cb-border` | `#1e3152` | 边框 |
| `--cb-border-strong` | `#2d4a7a` | 强调边框 |
| `--cb-primary` | `#3b82f6` | 主蓝 |
| `--cb-cyan` | `#22d3ee` | 数据高亮 |
| `--cb-text` | `#e6eefc` | 主文字 |
| `--cb-text-2` | `#9aadd0` | 次级文字 |
| `--cb-text-3` | `#6b82ab` | 三级文字 |

## 4. 组件规则

### 4.1 V10.1 加粗科技语言与「正在跑什么」

### 4.2 V10.2 按钮与交互态（来自 better-ui / better-accessibility / emil-design-eng / apple-design）

| Before | After | Why |
| --- | --- | --- |
| `transition: background-color .15s, border-color .15s` | `transition: background-color 140ms var(--ease-out), border-color 140ms var(--ease-out), box-shadow 140ms var(--ease-out), transform 120ms var(--ease-out)` | 精确指定属性，自定义强 ease-out，按压反馈即时 |
| 按钮无 `:active` | `transform: scale(.97)` on `:active` | 按钮必须「听见」点击（Emil） |
| Primary 为浅蓝底蓝字 | 蓝色渐变实心按钮 + 白色文字 + 内高光/外发光 | 主操作一眼可辨，科技感更强，蓝白对比达标 |
| 无 `:focus-visible` | 全控件 2px 蓝色焦点环 + 2px offset | 键盘可达（better-accessibility） |
| 抽屉/弹窗无入场或 `scale(0)` | `translateX(24px)` / `scale(.96)` + opacity，180–200ms ease-out | 非零缩放入场、来源一致、不拖慢高频操作 |
| Segmented 仅选中态变色 | hover 提亮 + active 按压 + 底部蓝色指示条 | 高频切换可感知、不靠动画拖慢 |
| Agent 卡 hover 仅换边框 | 蓝色边框 + 蓝色投影 + 按下微缩 `.995` | 整卡可点击的反馈明确，不改基础等高 |

- **高频操作零动画原则**：主题/动效/视图切换等高频按钮只做 120–140ms 即时反馈，不做弹跳；抽屉/弹窗属偶发操作，允许 180–200ms 入场。
- **动效开关与 reduced-motion**：`motion-off` 与 `prefers-reduced-motion` 下全部 transition/animation 归零，焦点与 active 反馈仍保留颜色变化。

- **更大胆的科技元素**：蓝色能量顶边与发光焦点、32px 工程网格 + 右上蓝色径向光、区块角标（corner brackets）、遥测条（TELEMETRY // AGENTS · ACTIVE · ENDED）、状态能量条、运行态脉冲徽章。仍保持高信息密度，不堆装饰动画。
- **Agent 当前活动显式化**：每张卡在角色头下方增加固定高度「活动条（Activity Bar）」，按优先级显示：
  1. 正在执行任务（有指派 / 活跃 turn）→ 蓝色 `▸ 正在执行：<任务标题>`
  2. 停滞 → 琥珀 `▸ 停滞：<原因/空闲时长>`
  3. 未正常结束 → 红色 `▸ 未正常结束：上一轮会话中断`
  4. 空闲/未上场 → 中性 `▸ 空闲：<时长>` 或 `▸ 最近动作：<事件摘要>`
  活动条是「当前正在跑什么」的第一视觉落点；当前任务行、动作/耗时仍保留在详情区作为精确信息。
- 数据来源不新增投影：任务来自 `assignedTaskOf`（Timeline 指派备注/最近任务更新），最近动作来自事件窗口 `collabRowsOf`，状态来自 `subagentTiming` 派生健康。

1. 所有可点元素有 pointer；卡片右上角统一 `›`；可展开用 `▸/▾` + aria-expanded + 计数。
2. 卡片等高（248px），上段 38px 角色头（角色/状态/›），下段上下文/任务/动作/耗时；异常操作不进卡片。
3. 机动 Agent 右侧折叠栏「机动 N ▸」默认隐藏，阶段耗时默认折叠。
 4. 任务筛选只针对**整个需求树**：默认仅进行中，已完成需求整棵隐藏，不出现占位行；另有仅已完成、显示全部。需求树与列内均倒序。
    - 筛选只决定整棵需求树是否渲染；树内所有节点（待办/进行中/已完成）始终全部显示，节点内部状态圆点、完成进度（如 0/1）、原有徽标均按原始值呈现，不因筛选改变或重算。
5. 不出现「需要你介入」横幅、⚠ 计数或重试/终止/询问按钮；宿主未注入 remote:subagents，禁止假入口。
6. 保留主题切换、动效开关、prefers-reduced-motion；默认浅蓝主题。

## 5. 状态清单

Agent 状态：正常 / 停滞 / 未正常结束 / 未上场；任务状态：进行中 / 已完成 / 受阻（受阻仅在显示全部时出现）；机动栏：隐藏/展开；抽屉：Agent 详情；空态：空会话、无进行中任务（不占行）、无快照。

## 6. 12 条设计原则自审

| # | 原则 | 结论 |
|---|---|---|
| 1 | 双主题强制（浅蓝默认+深蓝配套） | 通过 |
| 2 | 组件化语言（Command Bar/Segmented/Pill/Sheet/Metric） | 通过 |
| 3 | 蓝色主线与状态色不打架 | 通过 |
| 4 | 卡片等高、信息完整 | 通过 |
| 5 | 可点击/可展开/隐藏语义统一 | 通过 |
| 6 | 无假介入入口 | 通过 |
| 7 | 任务整条筛选、默认仅进行中、树倒序 | 通过 |
| 8 | 纵向紧凑、有效信息密度 | 通过 |
| 9 | 动效语义化与总开关 | 通过 |
| 10 | 可读性（正文对比度≥4.5:1） | 通过 |
| 11 | 无障碍（aria/键盘/focus-visible） | 通过 |
| 12 | 无外部依赖 | 通过 |

## 7. 一句话改观

从「灰白表单」升级为「蓝白高密度控制台」：组件统一、焦点清晰、信息更聚焦。
