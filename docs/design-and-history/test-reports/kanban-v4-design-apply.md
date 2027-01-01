# 测试报告：协作看板 V4.2 设计落地（kanban-v4-design-apply）

- 测试人：tester（对抗性验证，未修改任何业务代码与既有测试）
- 日期：2026-12-31
- 被测对象：`.dsh-created-plugins/90e457be-b13d-45ba-a175-a8a9e6b915c6/bundle/client.js`
- 被测版本：867 行 / 47,173B / mtime 2026-12-31 21:13 / md5 `552166512171d6fb43c57dbf4f725ab0`
  - ⚠️ 版本变更说明：测试进行中被测 bundle 从 20:55 版（838 行）更新为 21:13 版（867 行）。本报告全部证据取自 **21:13 版**；开发自测声明基于 20:55 版，其特征串结论已在 21:13 版复跑核实（见 §3）。21:13 版相对 20:55 版的可见改动：轮询 effect 改用 `listRef`/`catalogRef` 并收窄依赖、`setDark` 函数式更新、`--cb-bg-feed` 改为字面值 `#050505`/`#f2f2f0`（移除 color-mix 派生）、移除未使用的 `--cb-accent-dim` token、`stageWho` 改按最差健康选人（建6）、注册 teardown 对称化。
- 验证基准：PRD `docs/prd/kanban-v4-design-apply.md`（A1–A17）、设计方案 `docs/design/collab-board-v4.md`、原型 `design/collab-board-v4.html`
- 测试脚本（本次新写，非业务代码）：`.tmp-kanban-test/smoke.js`（VM 冒烟，88 断言）；`.tmp-kanban-test/dbg3.js`/`dbg4.js`（调试用）

## 1. 结论统计

| 结论 | 条目 | 数量 |
|------|------|------|
| 通过（本环境工具验证完成） | A7、A8、A9、A10、A14 | 5 |
| 通过（工具证据已取得，余留浏览器复核项） | A1、A2、A3、A4、A5、A6、A11、A16、A17 | 9 |
| 无法覆盖（需人工浏览器 / 权限受限） | A12、A13、A15 | 3 |
| 失败 | — | 0 |

> 「失败 0」指未发现 PRD 判据不满足；发现的轻微缺陷与文档不一致见 §4/§5/§6。A1/A2/A3/A5/A11/A16/A17 的 [目检] 部分与 A12/A15 必须在真实 GUI 复核后方可视为整条关闭（见 §7 复核步骤）。

## 2. 结论表（A1–A17 逐条）

| # | 判据 | 结论 | 证据 |
|---|------|------|------|
| A1 | 等宽字体 + 容器 border-radius=0 | 通过（待浏览器复核 computed style） | 冒烟断言：STYLE 含 `font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`（全站唯一）；`.dsh-cb-root *{box-sizing:border-box;border-radius:0;}` 强制直角；`.dsh-cb-dot{...border-radius:50%}` 为 8px 圆点例外（PRD F1.1 允许）。容器五类（卡/阶段条/任务卡/日志/空态框）均无 border-radius 声明 → 0。 |
| A2 | 深浅双主题 token | 通过（待浏览器复核 computed bg + 主题切换） | 冒烟断言：dark 行含 `--cb-bg:var(--dsw-alias-bg-base)`、`--cb-surface:var(--dsw-alias-bg-layer-1)`、`--cb-text:var(--dsw-alias-label-primary)`、`--cb-accent:#f5c518`、`--cb-bg-feed:#050505`、`--cb-green:#4ade80/--cb-yellow:#f5c518/--cb-red:#f87171`；light 行含 `--cb-accent:#b8860b`、`--cb-accent-text:#8f6400`、`--cb-bg-feed:#f2f2f0`、`--cb-green:#15803d/--cb-yellow:#a16207/--cb-red:#dc2626`。与 §3.1/§3.2 原值逐项一致。主题翻转由 `detectThemeDark()` 每 3s 探测 + 根 class `dsh-cb-dark/dsh-cb-light` 切换（N1 轮询周期内翻转，无需刷新）。观察项 O3（bg-feed 不再派生）。 |
| A3 | 琥珀配额 | 通过（代码级扫描；DOM 遍历待浏览器复核） | 代码级琥珀使用点全清单：①`--cb-accent/--cb-accent-text`（token 定义）②`.dsh-cb-mark`（顶栏 `▞`，§5②）③`.dsh-cb-count-acc`（`n/7` 徽标，§5①）④`.dsh-cb-stage.now`（当前阶段节点，§5①）⑤`.dsh-cb-stage-badge-now`（当前阶段卡徽标，§5① V4.2.1 F8 例外）⑥`.dsh-cb-meta-v-run`（健康=正常的「执行中 Xm」，§5③）⑦`:focus-visible` outline（N5）。日志角色名 `.dsh-cb-log-role`=`--cb-text-2` 灰、模式徽标 `.dsh-cb-badge`=灰、`// 更新于`=text-3 灰 ✓。**豁免判读（lead 确认）**：深色 `--cb-yellow:#f5c518` 为设计 §3.1 原文取值，用于「停滞」语义，不计入琥珀配额三处。`grep -o '#f5c518\|#b8860b\|#8f6400'` → 3/1/1（3 处 #f5c518 = dark accent、dark accent-text、dark yellow）。 |
| A4 | 无 keyframes；hover 仅 bg/border 0.15s | 通过（hover 目检待复核） | `grep -c '@keyframes' bundle` = 0；注入 STYLE 内亦无（冒烟断言）。`grep -o 'transition:[^;]*'` → 恰 3 处，均为 `transition:background-color .15s`（card/task/log-row），无 border-color 过渡、无其他属性。`prefers-reduced-motion` 归零规则存在。 |
| A5 | 阶段条 7 节点三态 + n/7 徽标 + 连接线 | 通过（工具部分；连接线 DevTools 目检待复核） | 冒烟断言（合成数据 stage=4「测试」）：7 节点顺序 `需求→PRD→设计→开发→测试→评审→交付`；class 分布 `done×4 / now / todo×2`；`.stage.now` = 琥珀文字 700 + `--cb-accent-subtle` 底 + `border:1px solid var(--cb-accent)` + `box-shadow:inset 0 -2px 0 var(--cb-accent)`（inset 2px 底边线）；已完成连线 `height:1px;background:var(--cb-green);opacity:.4`（实线）×4，未走到 `border-top:1px dashed var(--cb-border-active)` ×2；`n/7` 徽标 = `5/7` 且 `dsh-cb-count-acc` 琥珀描边；当前节点第二行角色小字「测试工程师」；节点 `height:30px` 单行。注意：`5/7` 口径 = 已到达阶段数（含当前），与原型示例一致（原型 4 done + 1 now = 5/7）。观察项 O1（PRD 所述「静态外圈」原型亦未渲染）。 |
| A6 | 三段式仪表卡 | 通过（结构工具验证；逐段目检待复核） | 冒烟断言：卡 = 恰 3 段 `dsh-cb-card-head / dsh-cb-hero / dsh-cb-meta`；head = dot+name+阶段徽标+健康右槽（4 子元素）；hero 标签 9px uppercase「上下文 Context」、大数值 22px/700 `tabular-nums`（47%）+ 辅助值「86.2k / 183.0k」；meta 为单 flex 行、`padding-top:10px;border-top:1px solid var(--cb-border)` 仅一条 1px 分隔线、含 动作/耗时 两组标签左数值右、行尾模式徽标 `dsh-cb-badge`。 |
| A7 | 进度条三档 + 无数据 | 通过 | 冒烟断言：47% → fill/hero 均默认绿（无 warn/danger 类，fill `width:47%`）；85% → `dsh-cb-meter-warn`（黄）；92% → `dsh-cb-meter-danger`（红）；fill 色三档样式齐备；`role:progressbar` + `aria-valuemin/max/now`(47) 具备（N5）；无数据卡（c-rev）不渲染 meter、hero=`—`、无辅助值。边界推演：`contextMeterTone` 为 `>90 danger、>80 warn、否则绿`，与「≤80 绿、>80 黄、>90 红」一致。 |
| A8 | 警示卡/未上场卡 | 通过 | 冒烟断言：failed 卡 class `dsh-cb-card-failed` + `.dsh-cb-card-failed{border-left:2px solid var(--cb-red);}`；stalled 卡同理（黄）；卡底恒 `background:var(--cb-surface)` 未整卡变色；未上场卡 `dsh-cb-card-off`（`opacity:.45`）+ 空心灰点 `dsh-cb-dot-off`（transparent + 1px 边框，无 glow 描边圈）+ 健康位「未上场」+ 两个 meta 值均 `—` + 无 meter；failed 卡动作位「上一轮未正常结束」；正常+执行中动作值带 `dsh-cb-meta-v-run` 琥珀（A3 §5③）。 |
| A9 | 任务三栏（受阻置顶） | 通过 | 冒烟断言：三列 `待办 · 3 / 进行中 · 1 / 已完成 · 2`（9px 大写标签+计数）；blocked 任务排待办首位且 `dsh-cb-task-blocked` + `.dsh-cb-task-blocked{border-left:2px solid var(--cb-red);}` + 红徽标 `dsh-cb-tbadge-blocked`；暂停/P1 徽标均为灰 `dsh-cb-tbadge`；已退役卡在已完成列带 `dsh-cb-task-muted`（`opacity:.6`）；完成对 `2/5` 位于 `justify-content:space-between` 行尾右对齐；标题 12px + `-webkit-line-clamp:2` 两行截断；空列渲染 `—`（第二棵树的进行中/已完成列）。 |
| A10 | 协作日志 | 通过（含已知差距 D1/D2 如实记录） | 冒烟断言：恰好 15 行（20 条事件截断，`LOG_LIMIT=15`）；最新在前（首行=seq 20）；每行恰 4 段 `log-time/log-role/log-gt/log-text`，`log-gt` 文本 `›`；时间 HH:MM 且 text-3 + tabular；角色名 text-2/700；内容单行省略；行间 `border-bottom:1px`（末行无）；hover `background:var(--cb-surface)`；终端底 `.dsh-cb-log{background:var(--cb-bg-feed);...}` 最深一层。已知差距：tool/call 事件无 `agent` 字段时角色名显示英文工具名（如 `team_task_update`，冒烟中实证存在该行）；带 `agent` 字段时显示中文（`主管`）。 |
| A11 | 顶栏无会话控件 + 虚线空态 | 通过（目检部分待复核） | 冒烟断言：header 恰 3 子元素（`▞` / `协作看板` / `// 更新于 HH:MM`）；全树无 `button/select/input/a` 元素；空会话渲染 `.dsh-cb-empty-box{border:1px dashed var(--cb-border);...}`，含「本会话暂无协作数据」+ 副文案 + `waiting for session projections…`，`$` 前缀经 `::before content:'$ '` 实现；无会话时「更新于」为空；bundle 全文无「未选择会话」字样。 |
| A12 | 实施生效（用户可见判据） | 无法覆盖（[人工]） | 需在真实 GUI 执行 Cmd+Shift+R 硬刷新后按 A1–A11 复核。本环境为子代理，未执行浏览器操作。 |
| A13 | 实施生效（状态判据） | 无法覆盖（权限受限） | `plugin_manager` 在 tester 子代理权限下被拒（需 danger-full-access，审批在本会话关闭）。需由 lead 或用户调用 `plugin_manager list_plugins` 确认 id `90e457be-b13d-45ba-a175-a8a9e6b915c6` 为 enabled + applied。旁证（非判据）：bundle 存在且 21:13 仍在更新，`package.json`/`cordis.patch.yml`/locale 产物齐备。 |
| A14 | 实施生效（产物判据） | 通过 | 对 21:13 版 bundle 复跑特征串 grep（带 `--` 防止 `--` 前缀被解析为选项）：`--cb-accent:#f5c518` ×1；`border:1px solid var(--cb-accent)`（当前节点琥珀边框）×1；`1px dashed` ×2（虚线连接线 1 + 虚线空态框 1）；`dsh-cb-meter-fill{height:100%;background:var(--cb-green);}`（进度条绿默认填充）×1；`dsh-cb-meta{display:flex`（三段式单行元信息）×1；`dsh-cb-log-gt` ×2（类定义+渲染处）；`border:1px dashed`（空态框）×1。禁词：`@keyframes`/`SessionPicker`/`labelIdle`/`dsh-cb-meta-row`/`未选择会话` 全部 0。与开发声明一致。⚠️ 开发声明「838 行」基于 20:55 版；21:13 版为 867 行，上述特征串在 21:13 版全部复核通过。 |
| A15 | 实施生效（稳定性判据） | 无法覆盖（[人工+工具]） | 需连续 3 次硬刷新 + 深浅主题各切一次后复查 A2/A1–A11。机制层面无自毁因素：样式随组件每次渲染注入、无 localStorage/缓存残留、主题探测每 3s 重跑。 |
| A16 | 「推进: <阶段>」徽标映射 | 通过（工具部分；目检待复核） | 冒烟断言逐一比对六卡徽标文字：产品经理→`推进: PRD`、UI 设计师→`推进: 设计`、开发工程师→`推进: 开发`、测试工程师→`推进: 测试`、评审员→`推进: 评审`、主管→`推进: 交付`（`ROLE_STAGE` 映射与 PRD A16 一一对应）；全板恰 1 个琥珀 `dsh-cb-stage-badge-now` 且在当前阶段卡上（`.dsh-cb-stage-badge-now{color:var(--cb-accent-text);border-color:var(--cb-accent);}`）；非当前阶段徽标为灰边框；「需求」节点无角色徽标/小字。⚠️ 名称口径：实现用「评审员/主管」（=PRD A16 用词），设计文档 §4.1 表格与原型卡为「评审 Agent/协调者」→ 记文档不一致 O4。 |
| A17 | 阶段点=对应 Agent 健康点 | 通过（工具部分；computed 逐像素比对待复核） | 冒烟断言：6 个阶段节点的 dot class 与对应卡头 dot class 逐一相同（failed/stalled/normal/off 全覆盖）；「需求」节点恒 `dsh-cb-dot-off`；阶段点与卡点共用同一组 `.dsh-cb-dot-*` 类与 token（全样式恰 4 组 dot 状态类）→ 同主题下 computed background-color 必然相同（类与 token 同源）。F8.1 最差健康推演（合成双 developer 同阶段）：normal+failed → 红点、normal+stalled → 黄点、normal+normal → 绿点、 standby（未上场）→ 灰空心点 —— `HEALTH_RANK {normal:1, stalled:2, failed:3}` 取最大，failed>stalled>normal 排序正确。 |

## 3. 开发自测声明复跑结果

| 开发声明 | 复跑结果 |
|----------|----------|
| `node --check` 通过（838 行） | ✅ 语法通过，但行数=**867**（bundle 在自测声明后于 21:13 又有更新）。21:13 版 `node --check` 重新通过。 |
| `--cb-accent:#f5c518` ×1 | ✅ ×1（21:13 版复核；注意 grep 需 `grep -o -e '...'` 或 `--`，否则模式被解析为选项误报 0） |
| 当前节点 1px 琥珀边框 ×1 | ✅ `border:1px solid var(--cb-accent)` ×1 |
| 虚线连接线 ×1 / 虚线空态框 ×1 | ✅ 合计 `1px dashed` ×2（连线 1 + 空态框 1），各自语义位置正确 |
| 进度条绿默认填充 ×1 | ✅ `.dsh-cb-meter-fill{height:100%;background:var(--cb-green);}` ×1 |
| 三段式单行元信息 ×1 | ✅ `dsh-cb-meta{display:flex...border-top:1px solid` ×1 |
| 日志 `›` 分隔符 ×2 | ✅ `dsh-cb-log-gt` ×2（样式+渲染） |
| 禁词 grep=0（@keyframes/SessionPicker/labelIdle/dsh-cb-meta-row） | ✅ 全部 0（另加验「未选择会话」=0） |
| VM 冒烟声称（阶段条三态+n/7、点色=健康双维度独立、需求恒灰、卡徽标琥珀描边、三段式卡、日志四段、空态虚线框） | ✅ 以独立编写的冒烟测试（88 断言）全部复现确认，见 §2 各条证据；测试脚本 `.tmp-kanban-test/smoke.js` |
| 已知差距 1：tool/call 行仅当事件带 agent 字段才显示中文角色名 | ✅ 证实（冒烟中 `team_task_update` 行角色名为英文工具名；带 agent 字段的行为「主管」）。判轻微缺陷 D1。 |
| 已知差距 2：耗时无累计字段 | ✅ 证实（`elapsed` 仅运行中回合= `now - active.since`，无跨回合累计；21:13 版未变）。判观察项 O5。 |

## 4. 缺陷清单

### D1（轻微）协作日志部分行角色名非中文角色名
- 复现：会话事件流中存在 `tool/call` 类型、`data.agent` 缺失的协作工具事件（如 `team_task_update`）→ 日志行角色位显示英文工具名。
- 期望（PRD F5）：每行 `HH:MM 角色名 › 内容`，角色名应为角色标识（原型亦用 wire name，故非硬伤）。
- 实际：无 agent 字段时回退 `data.name`（英文工具名）。
- 严重级别：轻微（开发已知并声明；事件源不携带 actor 属数据侧限制，非本次前端回归引入）。

### D2（轻微）「耗时」无累计口径
- 复现：Agent 运行中显示「耗时 = 本回合时长」；回合结束后该值基于 `lastTurnEndedAt` 展示空闲口径，无跨回合累计。
- 期望 vs 实际：PRD F3.3 仅要求「耗时 <值>」未定义口径 → 不判不满足；但与用户直觉的「累计耗时」可能不符。
- 严重级别：轻微/观察（开发已知）。

### D3（测试基建，详见 §5）开发自带测试 `tests/render-test.mjs` 崩溃中断

## 5. 测试基建问题（不改，仅列出）

1. **`tests/render-test.mjs` 断言过期导致崩溃**：复跑命令 `node tests/render-test.mjs` → `✗ main slot registered`，随后第 250 行 `TypeError: Cannot read properties of null (reading 'options')` 进程中断，其后的断言全部未执行。原因：该测试仍断言插件注册 `slots.main`，而实现按 PRD F6.1/设计 §2 已改为 `conversation.view` 会话侧 Tab。该测试须更新后方可作为回归门禁。
2. **`plugin_manager` 无法从受限子代理环境调用**（A13）：需要 danger-full-access；建议 lead 验收时亲自执行 `plugin_manager list_plugins` 核对 enabled/applied。
3. **`--` 前缀特征串的 grep 陷阱**：`grep -o '--cb-accent:#f5c518'` 会把模式当长选项解析而静默返回 0，任何复验者需使用 `grep -o -e '模式'` 或 `grep -- '模式'`。

## 6. 文档与原型不一致观察项（不计入失败，建议修订文档或确认口径）

1. **O1 状态点形状**：原型 `.dot` 无 `border-radius`（继承全局 `*{border-radius:0}`）= **方形点**；实现为 `border-radius:50%` **圆点**。PRD F1.1 自称「8px 状态圆点除外，与原型一致」自相矛盾（原型实际是方点）。A1 判据本身不受影响（五类容器均 0）。需产品确认最终形状。
2. **O2 当前节点「静态外圈」**：PRD A5 文字含「静态外圈」，但原型与设计 §② 均未渲染独立外圈（当前节点仅 subtle 底+1px 琥珀边框+inset 底边线）；21:13 版已移除未使用的 `--cb-accent-dim` token。实现与原型一致，判通过，PRD 文字建议修订。
3. **O3 `--cb-bg-feed` 派生方式**：§7 要求由宿主 `--dsw-alias-bg-base` 叠层派生（20:55 版用 color-mix）；21:13 版改为字面值 `#050505`/`#f2f2f0`（恰为 §3.1/§3.2 原值，A2 允许「或其宿主派生等价值」，字面原值本身合规）。但若宿主主题的 bg-base 非标准值，日志底与页面底的层级差不再随宿主保证。建议开发/设计确认取舍。
4. **O4 角色中文名口径**：PRD A16「评审员/主管」 vs 设计文档 §4.1/原型「评审 Agent/协调者」。实现取 PRD 口径。建议统一。
5. **O5 hero 与进度条间距**：原型 hero 区与 meter 之间 8px（`.agent-mid gap:8px`），实现同容器 gap 2px（meter 更贴近数值行）。视觉比对时可见，属实现与原型的细微偏差。
6. **O6 日志角色名语言**：原型日志角色名用 wire name（lead/ui-designer）；实现显示中文（主管/开发工程师）。PRD 未规定语言，实现更中文化；与 D1 相关，一并确认口径。

## 7. 覆盖缺口与人工复核步骤

以下条目无法在本环境闭环，建议 lead/用户按步骤复核：

1. **A12 + A15（硬刷新生效与稳定）**：打开当前会话 → 打开「协作看板」Tab → Cmd+Shift+R 硬刷新 → 确认无需其他操作即呈现 V4.2 样式（对照原型）；重复硬刷新 3 次、深/浅主题各切一次后再核对页面底/卡底/日志底三色与整体结构无回退。同时执行 `plugin_manager list_plugins` 确认 A13（enabled + applied）。
2. **A1/A2 computed style 抽查**：DevTools 抽查卡/阶段条容器/任务卡/日志窗/空态框 5 类元素 `border-radius`（应为 0）与 `font-family`（mono 栈）；读 `.dsh-cb-root`/`.dsh-cb-card`/`.dsh-cb-log` 三处 computed background-color，深色主题比对 `#0a0a0a/#111111/#050505`（或宿主派生等价值），切浅色后复查 `#fafafa/#ffffff/#f2f2f0`。
3. **A3 DOM 级琥珀扫描**：遍历看板 DOM，收集 color/border/background 含 `#f5c518/#b8860b/#8f6400`（或 accent token）的元素清单逐一对照 §5 三处 + F8 徽标例外 + focus outline；停滞语义的 `#f5c518`（dark yellow）按 lead 确认的豁免判读排除。
4. **A4 hover 观察**：悬停 Agent 卡/任务卡/日志行，确认仅背景色 0.15s 过渡、无位移/缩放/闪烁。
5. **A5/A6/A11/A16/A17 目检**：对照原型逐段比对阶段条三态与连线虚实、三段式卡结构、空态虚线框、六卡徽标文字、节点点色与卡点色一致性（DevTools 读二者 computed background-color 应相同）；A17 另需用真实停滞/失败/未上场会话各验一次颜色跟随。
6. **真实数据回归**：用本流水线真实会话（含受阻/暂停/已退役任务树）复核 A9 各状态；触发 `send_message`/`team_task_update` 等事件复核 A10 四段行与 ≤15 行截断。

## 8. 结论

在被测 21:13 版 bundle 上：**PRD A1–A17 未发现不满足项**；工具可覆盖的部分全部通过（VM 冒烟 88/88 断言 + 特征串/禁词 grep + 逻辑推演），开发自测声明的证据全部属实（其中行数声明对应旧版，已在 21:13 版复跑确认）。遗留 3 条无法覆盖（A12/A13/A15 均为人工/权限判据）与 6 条观察项、1 项测试基建缺陷（render-test.mjs 过期崩溃）。建议：开发修复 render-test.mjs 的 slots.main 断言；lead 验收时执行 §7.1 的 plugin_manager 与硬刷新复核；产品确认 O1（点形状）与 O4（角色名口径）。