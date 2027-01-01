# 测试报告：协作看板 V5 增强包（kanban-v5-enhancements，A1–A20）

- 测试人：tester（对抗性验证；未修改任何业务代码与既有测试）
- 日期：2026-12-31
- 被测对象：`.dsh-created-plugins/90e457be-b13d-45ba-a175-a8a9e6b915c6/bundle/client.js`（+ `bundle/index.js` Host 桩）
- **冻结版本**：1787 行 / 96,688B / mtime 2026-12-31 23:28 / md5 `98adc52d71456bcf49911ec670a1dc8f`；`node --check` 双文件通过
- 验证基准：PRD `docs/prd/kanban-v5-enhancements.md`（A1–A20，F11/F12 边界）、设计 `docs/design/collab-board-v5.md`（基线 collab-board-v4.md V4.3）
- 独立测试脚本：`.tmp-kanban-test/v5smoke.js`（VM 冒烟，**87 项断言，全部通过**，可复跑）；`.tmp-kanban-test/asar*.js`（宿主 asar 取证脚本）

## 0. ⚠️ 版本变动与门禁状态（必读）

1. **验收窗口内被测 bundle 三次变更**：22:30 版（1720 行）→ 23:09 版（1789 行，md5 `5c3c93e3…`）→ **23:28 版（1787 行，md5 `98adc52d…`，本报告冻结版本）**。门禁文件也在变（22:44→23:11→23:29）。本报告全部证据取自冻结版本。
2. **回归门禁（tests/render-test.mjs）当前不可用**：23:29 版门禁自身在第 433 行抛 `ReferenceError: renderNoFlush is not defined` 崩溃（测试代码未完成编辑），0 断言可执行 → 记基建问题 G1。
3. 上一可运行门禁（23:11 版，700 行，189 项断言）对 23:09 版 bundle 的结果为 **184/189，5 项失败**（§5.2），其中已复核项在冻结版上由本报告独立冒烟覆盖并通过（§5.3）。
4. 开发自测声明「render-test.mjs ALL 152 CHECKS PASSED」对应 22:44 版门禁+22:30 版 bundle 组合，本人于 22:57 独立复跑确认为真；其后双方均又迭代。

## 1. 结论统计

| 结论 | 条目 | 数量 |
|------|------|------|
| 通过（本环境工具验证完成；[目检] 部分另标注待复核） | A1–A8、A10–A12、A16、A18、A19、A20 | 15 |
| 失败 | **A9** | 1 |
| 部分通过（工具证据已取得，[人工] 部分待复核） | A13、A14、A15 | 3 |
| 无法覆盖（二期写入方未交付） | A17 | 1 |

> A9 是本报告唯一失败项，证据充分、可复现（§2.A9、§4.D1）。二期条目（A13–A20）按 lead 指示对客户端已实现部分做工具验证；A17 的写入方（lead/Host 侧落盘）不在本次交付范围。

## 2. 结论表（A1–A20 逐条）

> 证据约定：[冒烟 n] = `.tmp-kanban-test/v5smoke.js` 断言 n；[asar] = 对 DSH 安装 `app.asar` 的二进制取证（字段/签名以宿主 zod schema 与 README 原文为准）。

| # | 判据 | 结论 | 证据 |
|---|------|------|------|
| A1 | 完成列 44px 竖条 | 通过（目检待复核） | [冒烟] 4 条 roster 完成泳道自动 `dsh-cb-lane-collapsed`（+机动列折叠，共 5）；`flex:0 0 44px;min-width:44px` 且无宽度过渡；竖条顶点=列内最差健康（PRD 列 failed→`dsh-cb-dot-failed`）；`writing-mode:vertical-rl` 竖排「✓ PRD 角色名」；底部竖排耗时；列内有警示卡时左缘 2px 状态竖线（`.dsh-cb-lane-collapsed.dsh-cb-rail-failed{border-left:2px solid var(--cb-red);}`）；`tabIndex=0` + Enter/Space onKeyDown + focus-visible 琥珀 outline；hover 展开纯 CSS（`:hover .dsh-cb-lane-full{display:flex}`）、点击展开走 view-state（F5 记忆） |
| A2 | 卡片抽屉 | 通过（三断点宽度目检待复核） | [冒烟] 点卡任意处开抽屉（`data-agent-id` 卡 onClick）；CSS 断点 400px / ≤1024px 360px / ≤640px 100vw；× 按钮、遮罩 onClick、Esc keydown 三种关闭均有（Esc 处理 headless 安全守卫）；抽屉/遮罩无 transition；无 body overflow 锁定；同一时间单抽屉（单 drawerAgentId） |
| A3 | 抽屉面板结构 | 通过 | [冒烟] 抽屉头=点+角色名+阶段徽标+健康字+×（下缘 1px 分隔线）；「本轮动作」顶部含「仅内存事件窗口，不含宿主持久日志」；行 `HH:MM:SS › 摘要`；「历史动作」独立段落（**按 turnStart 时间切分**，非行数——开发自报 R4 已过时），本轮=since 之后、历史=之前，各 `slice(0, DRAWER_ROWS)` 20 行封顶；空列表显示 `—`；上下文段=大数值+辅助值+120×24 趋势线+刻度条（阈值与卡内一致）；耗时两行=当前轮/累计运行（**真实字段 `settledMs`**：「Milliseconds accumulated across completed turns」[asar zod schema 原文]，抽屉显示 7m/40m 正确）；交付物 3 行「— 待接入」占位；运行中卡抽屉内无操作行 |
| A4 | 迷你趋势线 | 通过 | [冒烟] 60×20 内联 SVG、`viewBox="0 0 60 20"` + `preserveAspectRatio="none"`、单 `<polyline>` `fill:none;stroke:currentColor;strokeWidth:1.5`、直线相连无平滑；色随阈值（92% 卡 → `dsh-cb-meter-danger`）；采样 <2 → 1px 虚线基线（`stroke-dasharray:3 3`）+「暂无采样」；`<title>`「上下文占用近 36 秒趋势」；数据仅内存 `sparkBuf Map`（12 点环形缓冲，pushSample 每轮询一次）——bundle 无任何采样持久化写入 |
| A5 | 低亮度模式 | 通过（computed filter 目检待复核） | [冒烟+静态] 深色 dim 组 `#6fae7f/#c98a8a/#b09428`、浅色组 `#4e8a5f/#b06a6a/#8a7430` 与 PRD 逐一一致；glow/dim/subtle alpha 减半（.10→.05、.12→.06、.06→.03）；整板兜底 `filter:saturate(.55) brightness(.82)`；文字 token 与布局不动；**B3 修正**：filter 移至内层包装器 `.dsh-cb-dim-filter.dsh-cb-dim-on`，不套在含 `position:fixed` 抽屉的祖先上（避免 filter 祖先拖走 fixed 层——冒烟验证抽屉不在 filter 包装器内）；◐ 按钮 `aria-pressed` + 状态持久化（F5） |
| A6 | 状态记忆 | 通过（localStorage 键 DevTools 查看待复核） | [冒烟] 抽屉按 agentId 跨重渲染保持且数据刷新（连开 3 次渲染仍在）；点击展开的完成列跨重渲染保持（hover 展开为纯 CSS 不记忆——`:hover` 与 `.dsh-cb-lane-open` 分离）；dim 经 localStorage 键 `dsh-cb-dim` 读写（`readDim/writeDim`，非浏览器运行时安全降级）；切换会话触发 `resetSessionViewState()` → 抽屉关闭、expandedDone/highlight/ask 清空、趋势缓冲 `sparkBuf.clear()`；主题跟宿主探测不记忆 |
| A7 | 阶段耗时 | 通过 | [冒烟] 列头第二行「· 耗时」：PRD 列=离开−进入=50m（事件窗口 `subagent/catalog` 时刻核算 10m→50m→55m ✓）；当前列实时增长（now−进入）；需求列与无数据显示 `—`；超 30m（`STAGE_TIME_WARN_MS`）仅数字转黄 `dsh-cb-late{color:var(--cb-yellow)}`、无徽标；纯客户端推导（`stageEnterMap`）不新增投影字段。**限制（开发自报 R3 属实）**：enter 时刻用 catalog 事件近似=Agent 首次进入会话时刻，非严格阶段进入时刻 |
| A8 | 任务反查 | 通过 | [冒烟] `[assign:developer]` note 提取（正则 `[a-z0-9_-]+`）；同 Agent 多任务取最近 `team_task_update` 的一条（tk2 晚于 tk1 ✓）；无标记/格式错误（`[assign: tester ]` 空格）显示 `—`，不影响备注原文（title 属性仍带全文）；点击 chip → 定位任务卡并挂 `dsh-cb-task-hl{border-color:var(--cb-accent)}`（1px 琥珀），**2s 后移除**（实测 2.1s 后类消失，`HIGHLIGHT_MS=2000` 静态定时非动画）；`scrollIntoView` 由 DOM 环境执行（VM 内守卫跳过） |
| A9 | 顶栏累计条 | **失败** | 详见 §4.D1。摘要：bar 本身结构正确（44px 横条、三枚 MetricCard、9px 标签+16px tabular、无子 Agent 整条隐藏、成本恒 `—`）；求和逻辑对「开发假设的 usage 形状」正确（[冒烟] devAssumed: `usage.inputTokens/outputTokens` 求和=1.0k/400 ✓）；**但该字段路径在宿主不存在**——[asar] `subagentTiming` zod schema = `{settledMs, active{since,through}, lastTurnCompleted?, lastTurnEndedAt?}`，**无 usage 字段**；真实用量在独立投影 `tokenUsage.totals.{uncachedInputTokens, outputTokens, cacheReadTokens, cacheWriteTokens}`（usage-projection.js 源码取证）。真实数据下 IN/OUT **恒显 `—`**（[冒烟] real 形状 → in=— out=—）。修复方向：改读 `values.tokenUsage.totals.uncachedInputTokens / outputTokens` |
| A10 | 失败聚合区 | 通过（恢复后 DOM 移除目检待复核） | [冒烟] 仅存在 failed/stalled 卡时渲染（隐藏不占位——`alerts.length===0 → null`）；标题「◐ 需要你介入 (2)」红字 11px/700、n 与 chip 数一致；chip=状态点+角色名+原因短语（failed「上一轮未正常结束」/ stalled「Xm 无投影推进」动态时长）；failed 红边排前、stalled 黄边在后（HEALTH_RANK 排序 ✓）；点击 chip → 打开该 Agent 抽屉 + 原卡 `dsh-cb-card-hl-*` 状态色边框 2s 移除 + scrollIntoView；**S5**：目标卡在折叠完成列内时先展开该列（冒烟实测 roster 折叠列 4→3） |
| A11 | 卡面精修 | 通过（与原型逐段目检待复核） | [冒烟] 卡面=角色行（点+名+健康字，浅色正常态健康字 `--cb-text-2` 灰 ✓）+ hero 块（label→数值→趋势线→刻度条，顺序实测 hero 内 label/value/spark/meter 且 gap 2px 不加大段距）+ 元信息块（动作/耗时/模式 + 任务行）+ 操作行（仅 failed/stalled）；历史/耗时明细/交付物只出现在抽屉；hover 仅 background/border-color 0.15s；`cursor:pointer` 仅可开抽屉的卡（off 卡 `cursor:default`） |
| A12 | 视觉纪律 | 通过 | [冒烟] 全 bundle+注入样式无 `@keyframes`；transition 全部在 `background-color/border-color .15s` 白名单（逐条正则核对 N 条规则）；新元素（chip/metric/spark/replay/drawer）组件规则只引用 `var(--cb-*)`（chip 段无硬编码新色、spark 用 `var(--cb-green)`、回放 range 用 `accent-color:var(--cb-accent)`）；dim 组 hex 为设计指定的 token 定义值（允许）；浅色主题 token 字面值系 lead 决定（见 O6）。注：light 发丝线 `--cb-card-line` 覆盖抽屉/chip/竖条/累计卡/log 边框（DevTools 逐件目检待复核） |
| A13 | （二期）三枚操作按钮显隐 | 部分通过（hover 目检待复核） | [冒烟] failed/stalled 卡元信息行下与抽屉底部出现「重试/终止/询问」三枚 9px 直角按钮（`dsh-cb-op` font-size:9px）；执行中/正常卡不显示；external 无行 |
| A14 | （二期）终止走 interruptByUser | 部分通过（真实打断效果需人工核实） | [冒烟] 点击「终止」→ `subagents.interruptByUser('v-ui')` 被调用（[asar] 该命令 zod 参数=`string` 即 childSessionId ✓，README 原文「Stop routes through `subagents/interruptByUser`」）；按钮处显示「已请求终止」反馈。真实 Agent 轮次状态变化需在真实 GUI 核实 |
| A15 | （二期）重试/询问走 subagents/prompt | 部分通过（目标 Agent 收到内容需人工核实） | [冒烟] 点击「重试」→ `subagents.prompt({requestId, childSessionId:'v-ui', delivery:'queue', content:[{type:'text', text:含重试指令}]})`，字段集与宿主 zod schema `{requestId, childSessionId, delivery(queue/steer), content[text|image], clientTimeZone?}` **逐字段吻合**（[asar]）；询问=输入行 Enter/发送按钮发送一句话；成功反馈「已发送重试指令/已发送跟进」；授权确认类操作未进看板（bundle 无 authoriz/confirm 类调用，仅 prompt/interruptByUser 两通道） |
| A16 | （二期）作用域边界 | 通过 | [冒烟] external 对象无操作入口（`opAvailability` 直接 `show:false`）；一次性 Agent：重试/询问按钮禁用 + 「一次性 Agent 无法续问，重试需重建」原因；**「终止」保持可用**（见 O5 口径分歧）；无命令通道时全部禁用 + 「宿主命令通道不可达」；校验失败反馈 `opFail{m}` 显示 error.message（代码路径）——「Team root 不 live」真实场景构造待二期人工 |
| A17 | （二期）快照落盘 | 无法覆盖 | 写入方=lead 或 Host 侧文件工具（PRD F12.2），本次交付不含写入方，工作区不会产生快照目录。客户端读取端已按 PRD 路径就绪（见 A18/A20 证据）；落盘后可用文件工具 list/read 校验 JSON 结构（ts/stage/agents[{id,health,pct}]/tasks、只含变更帧） |
| A18 | （二期）回放条帧驱动 | 通过（拖动手感目检待复核） | [冒烟] 回放条=「回放」标签+◀ ▶ 步进+range 拖动刻度+HH:MM:SS 时间戳+n/N 计数；拖动（onChange idx=1）→ 泳道列态由帧驱动（frame.stage=2 → 设计 NOW、之前列 done、之后 todo）、状态点色与卡数值帧驱动（v-dev failed/91%）、切换即时无过渡；读取分页 `{offset:1, limit:5000}`；帧按 ts 升序 |
| A19 | （二期）退出回放与「可回放」徽标 | 通过（真实落盘触发待人工复核） | [冒烟] 退出回放按钮 → `replay.active=false` → 泳道/点色/卡数值还原实时（dev 卡 92% 实时值回归）、徽标「可回放」重新显示；`changes` 订阅建立（workspaceFiles.changes）→ 新快照落盘即 refresh → 徽标出现（stub 层验证；真实落盘触发待人工） |
| A20 | （二期）客户端不写文件系统 | 通过 | [冒烟+grep] bundle 无 `require('fs')/node:fs/writeFile/appendFile/createWriteStream/mkdir`；无 `XMLHttpRequest/fetch/createObjectURL/Blob/document.write`；localStorage 仅 dim 键（`DIM_KEY`），趋势采样不落盘（N4 ✓）；回放读取全部经 `workspaceFiles.list/read/changes` RPC；路径=会话工作区 `<cwd>/.kanban/snapshots/<session-id>` 绝对路径（[asar] workspaceFiles README：六 RPC 均要求**绝对路径**、相对路径 `gateway/bad-request` ✓ 实现正确）；跨会话隔离=SessionId 鉴权 + 每会话只拼自己的 cwd/sessionId 目录（冒烟验证 sess5/sess6 各自路径） |

## 3. 开发自测声明复跑结果

| 开发声明 | 复跑结果 |
|----------|----------|
| node --check 双文件过 | ✅（22:30/23:09/23:28 三版均过） |
| render-test.mjs ALL 152 CHECKS PASSED | ✅ 属实（22:57 复跑 22:44 门禁+22:30 bundle）。**其后门禁扩到 189 项（23:11）并出现 5 项失败（§5.2），最终 23:29 版门禁自身崩溃（G1）** |
| 折叠 44px | ✅ [冒烟] |
| 抽屉三断点三关 | ✅ [冒烟]（三关=×/遮罩/Esc 均有实现；Esc 为全局 keydown 守卫） |
| 趋势线 12 点环形缓冲 | ✅ [冒烟]（SPARK_POINTS=12，pushSample 每轮询入队，超限 shift） |
| dim token+filter | ✅ [冒烟]（双主题 dim 组+alpha 减半+filter 内层包装器 B3） |
| 状态记忆 5 类 | ✅ [冒烟]（drawerAgentId/expandedDone/dim/localStorage/会话切换清空；B 布局 openMini 键以 flexCollapsed 形式保留——注意 flexCollapsed 未入会话重置清单，见 O7） |
| 阶段耗时事件窗口 | ✅ [冒烟]（数学正确；enter=catalog 事件近似=自报 R3 属实） |
| assign 提取+定位 | ✅ [冒烟]（定位+高亮+2s 移除全链路通过） |
| usage 求和 | ⚠️ **部分证伪**：求和逻辑对假想 shape 正确，但字段路径与宿主真实投影不符 → A9 失败（D1）。自报风险「usage 字段三候选兼容」被宿主 schema 取证否定 |
| 聚合 chip | ✅ [冒烟]（排序/原因/点击开抽屉+定位+展开折叠列 S5） |
| 卡面精修 | ✅ [冒烟] |
| F11 prompt/interruptByUser 调用断言 | ✅ [冒烟]（与宿主 zod schema 逐字段吻合） |
| one-shot 禁用+原因 | ✅ [冒烟]（重试/询问禁用+原因；终止保持可用=lead 决定，见 O5） |
| external 无入口 | ✅ [冒烟] |
| 失败反馈 | ✅ [冒烟]（opNoChannel/opOneShot/opFail/opXxxSent 四类反馈行均在按钮处渲染） |
| F12 读取端 list/read/changes | ✅ [冒烟]（含绝对路径优先+相对回退双模式——S1；changes 订阅+徽标） |
| 路径 .kanban/snapshots/<session-id> | ✅ [冒烟]（绝对 `<cwd>/.kanban/snapshots/<sid>`，相对回退 `.kanban/snapshots/<sid>`；workspaceFiles README 证实绝对路径为必须） |
| 无快照占位 | ✅ [冒烟]（无通道/无文件 → 「暂无快照」；error → 带截断原因） |
| 自报 R1 累计耗时三候选字段未证实 | ✅ 已证实：`totalDurationMs/durationMs` 宿主不存在，**第三候选 `settledMs` 命中真字段**（[asar] schema describe 原文） |
| 自报 R2 usage 字段三候选兼容 | ❌ 被否定：宿主无 `subagentTiming.usage`；真源为 `tokenUsage.totals.*` → D1 |
| 自报 R3 enter 用 catalog 事件近似 | ✅ 属实（观察项，见 A7） |
| 自报 R4 动作窗口按行数切分 | ⚠️ 已过时：23:09+ 版已改为按 turnStart 时间切分（更优） |
| 自报 R5 门禁桩非真实 React 提交 | ✅ 属实（桩展开函数组件、不重渲染——23:11 门禁 5 项失败中至少 B1 高亮/S5 展开两项在我的独立冒烟中通过，疑似桩伪失败；但门禁不可用期间无法在门禁内复核） |

## 4. 缺陷清单

### D1（严重-功能失效）A9 累计 TOKENS IN/OUT 恒显 `—`：usage 字段路径与宿主投影不符
- 复现：任何真实会话（宿主真实投影）打开看板 → 顶栏累计条 IN/OUT 显示 `—`，无论子 Agent 消耗多少 token。
- 期望（PRD A9/F8）：in/out = 会话各直接子 Agent 累计 usage 求和。
- 实际：实现读 `values.subagentTiming.usage.{input|inputTokens|promptTokens} / {output|outputTokens|completionTokens}`；[asar] 取证 `subagentTiming` zod schema 仅含 `{settledMs, active{since,through}, lastTurnCompleted, lastTurnEndedAt}`，**无 usage 字段**；真实 token 用量投影为独立单元 `tokenUsage`，形状 `{totals:{uncachedInputTokens, outputTokens, cacheReadTokens, cacheWriteTokens}, last}`（usage-projection.js）。VM 验证：构造真实形状数据 → IN/OUT 均为 `—`。
- 修复方向：改读 `values.tokenUsage?.totals.uncachedInputTokens` / `.outputTokens`（按子 Agent 的 tokenUsage 投影求和）。
- 严重级别：**高**（P8/A9 功能在真实数据下完全失效；VM 假数据下不可见，属开发自报 R2 风险落地）。

### D2（轻微）workspaceFiles list 目录判断字段名不匹配
- 复现：`loadSnapshots` 以 `e.directory === true || e.kind === 'directory'` 判断目录；[asar] 实际 entries 元素形状为 `{name, type: 'file'|'other'|'directory', …}` → 目录判断恒 false。
- 影响：文件名以 `.json` 结尾的**目录**会被当作快照文件读取而报错（被外层 catch 记为 error）；普通 `.json` 文件不受影响 → 功能基本可用，但与宿主 schema 不符。
- 修复方向：改判 `e.type === 'directory'`。
- 严重级别：轻微（边缘数据才触发；属本人新发现，开发自报风险未含此项）。

### D3（轻微）重试 prompt 文案硬编码中文
- 复现：英文 locale 下点「重试」→ 发送给 Agent 的指令文本仍是中文硬编码（`请重试上一轮未正常结束的任务…`）。
- 期望：跟随 locale（DICT_EN 存在但重试文本未走字典）。
- 严重级别：轻微。

## 5. 测试基建问题（不改，仅列出）

1. **G1 门禁崩溃**：23:29 版 `tests/render-test.mjs`（731 行）自身 `ReferenceError: renderNoFlush is not defined`（第 433 行），整门禁不可执行。验收结论当前只能依赖独立冒烟（87 断言）+ 上一可运行门禁的历史结果。
2. **G2 门禁与 bundle 版本错位**：23:11 门禁（189 项）对 23:09 bundle 报 5 项失败：①second failed chip (c4) clickable ②S5 c4 chip expands collapsed done lane ③B1 located task card amber highlight ④S1 dual-mode absolute→relative fallback ⑤relative path attempted。经独立冒烟在冻结版复核：②③④⑤对应行为均通过（§2.A8/A10/S5、F12 双模式），①未单列复核（chip 点击链路已被 ②覆盖）——**初步判断为门禁桩伪失败或 23:28 版已修复**，需门禁修复后在冻结版上复跑确认。
3. **G3 版本流水**：验收窗口内 bundle 三次变更、门禁两次变更；建议开发在提交验收时冻结版本（md5）并停止编辑，门禁修复后以同组合复跑。
4. `plugin_manager` 状态查询（若需核对 enabled/applied）仍需 lead 权限，本次未执行（沿用 V4 报告的限制说明）。

## 6. 观察项与口径分歧（不计失败）

1. **O1** 二期客户端实现先行：PRD 载明「一期不实施 F11/F12」，但本次交付已含 F11 客户端调用与 F12 读取端——超出/先行于 PRD 分期，按 lead 指示纳入验证。
2. **O2** 抽屉含 S1 操作行：与 PRD F2「抽屉只读，不含任何发起操作控件」（一期语境）字面冲突，符合 F11「抽屉底部同样提供」——建议 PRD 修订 F2 措辞。
3. **O3** 快照路径：PRD F12.2 修正（`<workspace>/.kanban/snapshots/<session-id>`）为准，实现一致；设计文档 §S2 的 `~/.dsh/` 旧路径已废弃（读取端未引用）✓。
4. **O4** 阶段 enter 用 catalog 事件近似（R3）：耗时=Agent 首次出现在事件窗口至今，阶段并行/重入时口径偏差；建议后续引入真实 `pipelineStage` 变更事件。
5. **O5** 一次性 Agent 的「终止」保持可用：与 PRD F11「仅 continuable 可被 prompt/interrupt」字面冲突；与设计 §S1/宿主 README（「continuable 与一次性子 Agent 的主 Stop 都走 interruptByUser」）一致，代码注明 lead 决定。建议 PRD 修订为「prompt 仅 continuable；interrupt 按 README 语义」。
6. **O6** 浅色主题 token 为字面值（纯白锚点+中性灰，代码注明 lead decision 覆盖 md §3.2 暖白）；A2/V4 时代的「宿主派生」口径由该决定替代，需设计文档补记。
7. **O7** `flexCollapsed`（机动列折叠态）不在 `resetSessionViewState` 清单中，跨会话保持；PRD F5 未定义其记忆范围，建议明确。
8. **O8** 开发自报 R4 已过时（时间切分优于行数切分），开发声明需随版本更新。

## 7. 覆盖缺口与人工复核步骤

1. **A12/A15（硬刷新与稳定性）**：硬刷新后按 A1–A12 复核；连续 3 次刷新+主题切换复查。需 lead/用户在真实 GUI 执行。
2. **A13 hover、A11 原型比对、A1 三断点宽度**：DevTools/computed style 目检。
3. **A14/A15 真实效果**：真实会话点击「终止」后核实子 Agent 轮次状态变化；点「重试/询问」后在事件日志核实 prompt 送达与 Agent 回应。
4. **A16 校验失败场景**：构造 Team root 不 live 的真实场景，确认按钮处显示返回的失败原因。
5. **A17**：lead 侧实现快照落盘后，用文件工具 list/read 校验 `<workspace>/.kanban/snapshots/<session-id>/<ts>.json` 结构（变更帧、<100KB）。
6. **A18/A19 拖动手感与真实落盘徽标**：真实快照落盘后拖动回放条核对帧渲染。
7. **A9 修复后回归**：改读 `tokenUsage.totals` 后用真实会话核对 IN/OUT 求和值。

## 8. 结论

冻结版 bundle（23:28，md5 `98adc52d…`）上：**A1–A20 中 15 条通过（工具验证）、1 条失败（A9，usage 字段路径错，宿主 asar schema 取证+VM 双重证实）、3 条部分通过（A13–A15 工具证据已取得，真实效果待人工）、1 条无法覆盖（A17，写入方未交付）**。独立冒烟 87/87 通过；门禁自身崩溃（G1）为当前最大基建风险。修复优先级：①D1（A9 改读 tokenUsage 投影）②G1 门禁修复后冻结版本复跑 ③D2 字段名对齐 ④O5/O2 口径修订。