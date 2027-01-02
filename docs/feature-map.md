# 炼丹炉 Feature Map（行为级功能地图）

借鉴 `poteto/verification-skill-example`：每个功能回答四个问题——**有什么 / 怎么进入 / 怎么驱动 / 常见坑**。
改动 UI 时只打开对应分区，回归时按文末顺序从上到下扫一遍。

## 1. 会话侧「炼丹炉」Tab
- **有什么**：与当前会话绑定的只读视图，主题跟随宿主深浅，无会话切换控件。
- **怎么进入**：DSH 对话标签栏「炼丹炉」。
- **怎么驱动**：`node tests/render-test.mjs` 驱动 `runPlugin` 的 slot 注册与 `rerenderNow()`；真实界面 `Cmd+R` 后读 AX 树。
- **常见坑**：cordis 按需注入 `remote:subagents` 必须 try/catch 安全探测，否则整板空白；slot 必须返回 React element。

## 2. Agent 角色卡与活动条
- **有什么**：等高卡片，角色行 + 活动条（RUN/STALL/ENDED/IDLE + 正在执行什么）+ 上下文趋势/刻度 + 当前任务/动作/耗时；点击进 Agent 详情抽屉。
- **怎么进入**：流水线 × Agent 区块。
- **怎么驱动**：门禁用 `makeSessions()` 注入不同健康度与上下文占用；真实界面读 AX 卡片文本。
- **常见坑**：卡片必须等高；百分比是**上下文窗口容量占用**，用 10 格离散刻度（`role="meter"`）表示，不是任务进度条，80% 预警、90% 危险；「未正常结束」指的是子 Agent 会话中断，不是业务失败；不要加宿主未授权的介入按钮。

## 3. 需求树（整棵需求筛选 + 完成进度）
- **有什么**：`仅进行中 / 仅已完成 / 显示全部` 筛选**整棵需求树**，树内节点永不筛选；树标题显示 `done/total` 与进度条；树与列内均倒序。
- **怎么进入**：任务树区块右上分段控件。
- **怎么驱动**：门禁 `V10 tree-level filter` 与 `V1.1 requirement progress` 场景；真实界面确认进行中需求显示待办/进行中/已完成全部节点。
- **常见坑**：最容易误写成按节点 `status` 过滤；`treeModeOf` 只看整棵树是否还有未完成节点。

## 4. 三列任务与依赖图
- **有什么**：待办/进行中/已完成三栏（受阻置顶、标题两行截断），可切「依赖图」；从卡片任务 chip 可定位高亮。
- **怎么进入**：需求树区块右上「三列 / 依赖图」。
- **怎么驱动**：门禁 `TaskCard` / `DepGraph` 场景；点击 chip 验证自动切到「显示全部」。
- **常见坑**：定位不在当前筛选内的任务时必须先切「显示全部」再高亮。

## 5. 顶栏遥测与瓶颈提示
- **有什么**：`SYS // TELEMETRY`、LIVE/IDLE、更新时间、常驻瓶颈阶段提示（仅存在真实耗时数据时）、动效开关 ⏯、低亮度挂件 ◐。
- **怎么进入**：炼丹炉顶部。
- **怎么驱动**：门禁注入 `subagent/catalog` 事件驱动 `stageDurations`；真实界面读 AX 顶栏文本。
- **常见坑**：瓶颈数据必须来自真实事件窗，不能编造；阶段耗时默认折叠。

## 6. 协作日志与发起流水线
- **有什么**：终端式 append-only 流式日志（最新在前，滚出可视区显示「↓ N 条新日志」，支持关键词筛选与一键清除，仅影响展示）；「▸ 发起流水线」把一句话需求填入输入框。
- **怎么进入**：协作日志区块。
- **怎么驱动**：门禁 `F7` 流式日志场景；真实界面点击发起流水线确认填入。
- **常见坑**：非协作事件（如 `assistant/live-chunk`）不得进日志；不得出现「需要你介入」或重试/终止/询问按钮。

## 7. 安装、图标与更新
- **有什么**：仓库根即插件包 `dsh-alchemy-furnace`，36×36 透明炼丹炉图标；`market-index.json` 登记版本与 commit。
- **怎么进入**：DSH Plugins → Installed / Discover。
- **怎么驱动**：`node scripts/doctor.mjs` 校验门禁/发布清单/图标/索引；Discover 添加索引源后查看 Update available。
- **常见坑**：Git 包在 Installed 详情页没有 Versions 区块（那是 registry 包专属）；改名需要一次性重装；不要把设计历史归档打进发布包。

## 回归扫描顺序（从上到下）

1. `node scripts/doctor.mjs`（确定性门禁 + 发布清单 + 索引 + 体积红线）
1. GitHub Actions `doctor` 工作流（push/PR 自动跑 doctor 并检查 market-index.json 是否最新）
2. 真实界面 `Cmd+R`：1 个「炼丹炉」tab、SYS 遥测、瓶颈提示、整树筛选与进度条
3. Plugins 页：包名 `dsh-alchemy-furnace`、代码来源、图标、无包元信息错误
4. UI 走查清单逐项比对（`docs/design-and-history/ui-walkthrough-checklist.md`）
