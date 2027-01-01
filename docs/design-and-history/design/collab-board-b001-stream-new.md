# B-001 补齐 V7 F7「↓ N 条新日志」提示行 · 交互与视觉设计方案

> 版本：v1.0（2027-01-01）  角色：ui-designer  订单：软件工厂 B-001
> 依据：`agent-team/docs/prd/kanban-b001-stream-new.md`（A1–A11）、`agent-team/docs/design/collab-board-v7.md`（F7，第 103–109 行）、`agent-team/README.md`（UI 设计原则 12 条自审清单）
> 代码只读核对：`.dsh-created-plugins/90e457be-b13d-45ba-a175-a8a9e6b915c6/bundle/client.js`（`STYLE` 第 1942–2265 行、`LogColumn` 第 1423–1438 行、`DICT_ZH.streamNew` 第 221 行、`DICT_EN.streamNew` 第 331 行、`buildLog` 第 503–505 行、`LOG_LIMIT = 15` 第 51 行、`viewState` 第 619–642 行、`motion-off` 第 1950–1957 行）
> 状态：按订单范围由 lead 即时批准；本文件为唯一交付物，不改动任何业务代码、不执行终端命令。

## 0. 设计定调（一句话）

在既有 V7 协作看板的日志终端语言之上，增加一个**视口底部居中、只占用一行的轻量琥珀描边按钮**；它不进入日志行列表、不占 15 行配额、不播入场动效，点击后瞬时定位到最新日志并清零消失。全部视觉仅引用既有 token，不新增组件体系、不新增 keyframes、不新增文案键。

### 0.1 只读代码核对的关键事实（决定设计落点）

| # | 事实 | 证据（client.js） | 对设计的影响 |
|---|---|---|---|
| 1 | 日志区容器为 `.dsh-cb-log`，空态复用 `.dsh-cb-empty` + `t("emptyLog")` | 1423–1438, 2149–2158 | 提示行挂在 `.dsh-cb-log` 之外，不进入 15 行列表 |
| 2 | `buildLog()` 返回 `collabRowsOf(...).slice(0, LOG_LIMIT)`，**最新行在最前**，`LOG_LIMIT = 15` | 51, 503–505 | "滚到最新日志末尾"的实现是让 `.dsh-cb-log` 的首行 / 日志窗顶端进入可视区，禁止按 DOM 末尾滚到底 |
| 3 | 中英文案键已存在：`streamNew: "↓ {n} 条新日志"` / `"↓ {n} new log rows"` | 221, 331 | 提示行文本节点直接取 `t("streamNew", { n })`，不拆串、不加前后缀 |
| 4 | 样式表定义 8 个 keyframes，动效总开关 `.dsh-cb-root.motion-off` / `body.motion-off` 与 `prefers-reduced-motion` 双写兜底 | 1950–1967 | 提示行出现/消失零动效；hover 过渡受总开关与系统减弱动效归零 |
| 5 | `.dsh-cb-dim-filter.dsh-cb-dim-on` 使用 `filter`，会成为 `position:fixed` 的包含块；fixed 抽屉按 B3 放在 filter 外 | 1976–1980, 1842, 2165 | 提示行固定层必须与 `Drawer`/`LauncherDialog` 同层（filter 外），避免 dim 模式被拖走 |
| 6 | 全局 `:focus-visible` 为 `2px solid var(--cb-accent)` + `outline-offset:2px`；按钮统一 `transition:.15s` | 1949, 1988–1993, 2200–2215 | 提示行直接继承焦点环与过渡纪律，不新增焦点样式 |
| 7 | 日志计数徽标为 `t("logCount", { n: log.length })`（「最新 {n} 条」/「last {n}」） | 151, 261, 1908–1910 | 计数徽标仍显示可见行数（≤15），不显示未读 N；与提示行 N 各自独立 |

---

## 1. 信息架构

**页面清单**：单页——`conversation.view` 插槽内的「多 Agent 协作看板」标签（无新增页面、无新增路由、无新增弹层）。

**区块划分与提示行层级**（自外向内）：

```
.dsh-cb-root（滚动容器 + 主题类 + motion-off 类）
├─ <style> STYLE（追加 6 条规则：容器 / 按钮 / 浅色发丝线 / 悬停 / 浅色悬停 / 响应式；0 新增 keyframes）
├─ .dsh-cb-dim-filter（B3：dim 滤镜内，不含 fixed 层）
│   ├─ .dsh-cb-header（Logo / 标题 / LIVE / 动效开关 ◐ / 发起流水线）
│   ├─ MetricBar / ReplayBar / StageDuration
│   └─ .dsh-cb-body
│       ├─ section「Pipeline × Agents」
│       ├─ section「Task tree」
│       └─ section「Activity log」
│           ├─ .dsh-cb-section-label + .dsh-cb-count（logCount，≤15）
│           └─ .dsh-cb-log（≤15 行 .dsh-cb-log-row，或 .dsh-cb-empty 空态）
├─ .dsh-cb-stream-new  ← 本次新增：position:fixed 视口底部提示层（N≥1 且已恢复可见时挂载）
│   └─ button.dsh-cb-stream-new-btn（文本 = t("streamNew", { n })）
├─ Drawer（z-index:50，既有）
└─ LauncherDialog / CompareDialog（z-index:60，既有）
```

**信息层级说明**：提示行是「瞬时动作提示」，不属于日志内容，也不属于区块逻辑分组（不放在 `.dsh-cb-section-label`、不进 `.dsh-cb-log`、不改 `.dsh-cb-count`）。它只承载一个信息：未读条数 N + 向下/回到最新动作的语义（由既有 `↓` 字形与按钮语义承担），不附加时间戳、角色名、摘要或第二个操作。

---

## 2. 交互说明

### 2.1 可见性判定与状态机

- **日志窗可见性 `logVisible`**：以 `.dsh-cb-log` 与看板滚动容器 `.dsh-cb-root` 可视区的交集是否为 0 判定（IntersectionObserver，`root = .dsh-cb-root`，`threshold = 0`）。页面滚出、看板标签失活、视口缩窄导致的完全不可见均计入；抽屉/弹窗遮罩**不**计入不可见（避免打开详情抽屉误累计未读）。
- **未读计数 `unread = N`**：纯客户端推导，随事件流增量，仅统计 `logVisible === false` 期间新增的日志条数（按事件 seq 去重，不受 15 行展示上限截断）；`logVisible === true` 时新行直接追加，N 不变。会话切换走既有 `resetSessionViewState()` 归零。
- **提示行出现条件**：发生过 `false → true` 恢复可见且 `N ≥ 1`。一旦出现，**保留至点击清除**（期间用户自行滚回/再次滚出日志窗、再次切换可见性，均不自动消失，也不自动滚动）；N 仅在不可见期间新增时更新文案中的数字。

| 状态 | 触发 | N | 日志行 | 提示行 | 滚动位置 |
|---|---|---|---|---|---|
| `idle`（默认/空态） | 首次渲染、N=0 滚动或可见性反复切换 | 0 | 沿用既有 `.dsh-cb-empty` 或 ≤15 行 | **不挂载** | 不动 |
| `accumulating`（静默累计） | 日志窗不可见期间注入 k 条新日志 | `N += k`（k=16 则 N=16，不截断为 15） | 不可见期间**暂停追加**（数据缓冲），恢复可见时一次性补齐最新 15 行；已有行 DOM 不重绘 | **不出现**（尚未恢复可见） | 不动 |
| `notified`（提示态） | 日志窗由不可见恢复可见且 N≥1 | 保持 k | 恢复可见时补齐 DOM，新补齐行标记 `seenLogSeqs` 不播入场动效；已有行 hover/选中态保持 | **出现**，文案 `↓ k 条新日志` / `↓ k new log rows` | 不动（不抢焦点、不自动滚） |
| `notified` + 再次不可见 | 用户未点击提示行又滚出/切走 | 保持 k；若期间再来 m 条则 `N = k + m` | 同上缓冲纪律 | **保留**（点击前不清除；整个标签失活时随根容器隐藏，状态不丢） | 不动 |
| `cleared`（点击后） | 点击提示行（或按 Enter / Space） | 归 0 | 行 DOM 不重绘、hover/选中态不变 | **消失**（卸载） | 瞬时定位到最新日志行进入可视区（`behavior: "auto"`） |

**点击定位语义（重要）**：现有 `buildLog()` 是**最新行在前**（`slice(0,15)`，第 503–505 行），因此点击后应让 `.dsh-cb-log` 的首条 `.dsh-cb-log-row`（即最新日志行）进入可视区（对 `.dsh-cb-log` 或首行调用 `scrollIntoView({ block: "nearest" })`，或直接滚动 `.dsh-cb-root` 使日志区顶端可见）；不得按普通聊天窗习惯滚到 DOM 末尾（那会落到最旧行）。滚动为瞬时，无平滑动画（原则 8）。

**边界约定（不扩展 PRD 范围）**：
1. 回放态（`viewState.replay.active`）与快照对比对话框打开期间为只读历史视图，不显示提示行且不累计 N；退出回放后重新以实时流为准。
2. 空会话（`sessionId === "" || !hasCollab`）沿用既有 `.dsh-cb-empty-box`，提示行不挂载、N 归零。
3. 语言切换时提示行文案由 `t("streamNew", { n })` 每次渲染即时重算，中文「↓ {n} 条新日志」/ 英文「↓ {n} new log rows」精确同步，不缓存字符串。

### 2.2 提示行按钮的完整状态表

| 状态 | 视觉与行为 | 判定 |
|---|---|---|
| **默认** | 单行按钮：浅色 `--cb-surface` 底 + `1px --cb-card-line` 发丝线 + 左侧 `2px --cb-accent` 状态竖线；文字 `--cb-accent-text`，`12px`、`tabular-nums`；底部居中，高 ≥32px | N≥1 且已恢复可见 |
| **悬停** | 底色 `--cb-surface-hover`，边框 `--cb-card-line-hover`（浅色）/ `--cb-border-active`（深色），左侧状态竖线保持 `--cb-accent`；过渡仅 `background-color .15s, border-color .15s` | `:hover` |
| **键盘 focus-visible** | 继承全局 `.dsh-cb-root :focus-visible`：`outline:2px solid var(--cb-accent); outline-offset:2px`；Tab 可达，Enter / Space 与点击等价 | `:focus-visible` |
| **按下/激活** | 无新增按下态、无按压位移、无缩放；点击即时滚动并卸载 | `click` / `keydown` |
| **禁用** | **不存在**：N=0 时按钮整条不挂载（而非置灰禁用），保持"无未读即无提醒"的零噪音 | N=0 |
| **加载** | **不适用**：纯客户端同步从现有事件流推导，无异步请求，不出现 spinner 或骨架 | — |
| **错误** | **不适用**：本组件不新增错误文案或错误态；事件流异常时沿用既有 `.dsh-cb-empty` / `LIVE→IDLE` 表达，且不得因异常路径伪造 N | — |
| **空态** | 日志区空态沿用 `t("emptyLog")`（「暂无协作动作记录。」/「No collaboration activity yet.」）；N=0 时无提示行；若空态期间发生不可见新增（N≥1），提示行按 N 显示，不依赖日志区是否为空 | `rows.length === 0` |

### 2.3 无障碍语义

- 按钮为标准 `<button type="button">`（原生 `role="button"`），`aria-label` 与 `title` 均取 `t("streamNew", { n })`，与可见文本逐字符一致，不新增文案键（A11）。
- 外层 `.dsh-cb-stream-new` 设 `role="status" aria-live="polite"`：提示行出现时朗读一次 N，不抢走当前焦点；N 仅在不可见期间增长，因此不会在用户阅读时反复播报。
- 语义不只靠颜色：文案自带 `↓` 方向符、数字 N 与本地化量词，琥珀仅作语义强调；`tabular-nums` 保证数字变化时宽度稳定、不抖动。
- 定位层 `pointer-events:none`，仅按钮 `pointer-events:auto`，不拦截看板其余区域点击；`z-index:40` 低于抽屉 50 与模态 60，弹层打开时提示行不会穿透可点。

---

## 3. 组件映射（复用优先，零新增体系）

| 区块 / 元素 | 使用的既有组件或原语 | 本次映射 | 新增内容 |
|---|---|---|---|
| 根容器与主题层 | `.dsh-cb-root` + `.dsh-cb-dark` / `.dsh-cb-light` + `.dsh-cb-dim` + `motion-off` | 提示行挂在同一根下，自动继承主题、dim token 覆盖与动效总开关 | 无 |
| 固定层定位策略 | B3 规则：fixed 抽屉位于 `.dsh-cb-dim-filter` 外（client.js 1842、2165） | `.dsh-cb-stream-new` 与 `Drawer` 同层，避免 dim `filter` 创建 fixed 包含块 | 新增 1 个容器类 |
| 提示按钮 | 琥珀描边按钮原语：`.dsh-cb-launch-btn` / `.dsh-cb-modal-primary`（`--cb-accent-text` + `--cb-accent` + `--cb-surface` + `.15s` 过渡） | 复用同一 token 组合，追加左侧 2px 状态竖线与浅色发丝线 | 新增 1 个容器类 + 1 个按钮类（共 6 条规则，见 §3.2；0 新增 keyframes） |
| 焦点环 | `.dsh-cb-root :focus-visible`（1949） | 直接继承 | 无 |
| 日志终端 / 行 / 空态 | `.dsh-cb-log`、`.dsh-cb-log-row`、`dsh-cb-enter-fast`（`rise` 0.2s）、`.dsh-cb-empty` | 原样沿用，append-only、超过 15 行移除最旧无退出动效 | 无 |
| 区块计数 | `.dsh-cb-count` + `t("logCount", { n: log.length })` | 原样沿用，不显示 N | 无 |
| 文案 | `DICT_ZH.streamNew` / `DICT_EN.streamNew`（221、331） | 原样复用，无新增键 | 无 |
| 状态与动效开关 | `viewState` / `resetSessionViewState()` / `MOTION_KEY` / `body.motion-off` | 复用同一状态容器与总开关 | 仅新增内存态 `unread` / `logVisible` / `shown`（不落盘、不加投影） |

**不新增的组件**：不引入 toast 库、动画库、图标库、外部字体或第三方 UI 包；不使用与 V6/V7 终端语言割裂的浮层卡片/圆角药丸/阴影弹窗。

### 3.1 完整双主题 token 层（内嵌，不以"沿用基线"省略）

提示行使用下列既有 token；两主题均完整列出，均无新增 token 定义。

| Token | 深色 `.dsh-cb-dark` | 浅色 `.dsh-cb-light`（默认） | 提示行用途 |
|---|---|---|---|
| `--cb-bg` | `var(--dsw-alias-bg-base)` | `var(--dsw-alias-bg-base)`（纯白） | 根背景（不直接用于按钮） |
| `--cb-bg-feed` | `#050505`（支持 `color-mix` 时 `color-mix(in srgb, var(--dsw-alias-bg-base) 96%, #000)`） | `#f2f2f2`（同 `color-mix` 覆盖） | 日志窗底色，提示行悬浮其上需保持区分 |
| `--cb-surface` | `var(--dsw-alias-bg-layer-1)` | `#ffffff` | 按钮默认底色 |
| `--cb-surface-hover` | `var(--dsw-alias-bg-layer-2)` | `#f7f7f7` | 按钮悬停底色 |
| `--cb-border` | `var(--dsw-alias-border-l1)` | `var(--dsw-alias-border-l1)` | 深色按钮外框 |
| `--cb-border-active` | `var(--dsw-alias-border-l2)` | `var(--dsw-alias-border-l2)` | 深色悬停外框 |
| `--cb-card-line` | `transparent` | `#e3e3e3` | **浅色发丝线**（强制条款） |
| `--cb-card-line-hover` | `transparent` | `#d6d6d6` | 浅色悬停发丝线 |
| `--cb-text` | `var(--dsw-alias-label-primary)` | `var(--dsw-alias-label-primary)` | 日志正文（对比度基准） |
| `--cb-text-2` / `--cb-text-3` | `var(--dsw-alias-label-secondary)` / `tertiary` | 同左 / `#7d7d7d` | 时间戳与次级元信息 |
| `--cb-accent` | `#f5c518` | `#b8860b` | 按钮左侧 2px 状态竖线、focus-visible 环 |
| `--cb-accent-text` | `#f5c518` | `#8f6400` | 按钮文字（未读计数语义） |
| `--cb-accent-subtle` | `rgba(245,197,24,.06)` | `rgba(184,134,11,.07)` | 备用（本提示行不使用，避免底色变重） |
| dim 覆盖 | `--cb-accent:#b09428; --cb-accent-text:#b09428` | `--cb-accent:#8a7430; --cb-accent-text:#8a7430` | `.dsh-cb-dim` 挂在根上自动生效，无需额外规则 |

**对比度核对**：浅色 `--cb-accent-text:#8f6400` 对 `--cb-surface:#ffffff` ≈ 5.26:1，对 hover `#f7f7f7` ≈ 5.05:1，dim 态 `#8a7430` 对 `#ffffff` ≈ 4.55:1；深色 `#f5c518` 对 `--cb-surface`（深色层）> 10:1。均满足正文 ≥4.5:1。

### 3.2 建议追加到 `STYLE` 的样式配方（实现参考，0 新增 keyframes）

```css
/* 固定层：与 Drawer 同在 .dsh-cb-dim-filter 之外，避免 dim filter 产生 fixed 包含块 */
.dsh-cb-stream-new{position:fixed;left:16px;right:16px;bottom:16px;z-index:40;display:flex;justify-content:center;pointer-events:none;}
.dsh-cb-stream-new-btn{pointer-events:auto;font-family:inherit;font-size:12px;line-height:1.4;min-height:32px;padding:8px 16px;white-space:nowrap;font-variant-numeric:tabular-nums;cursor:pointer;color:var(--cb-accent-text);background:var(--cb-surface);border:1px solid var(--cb-border);border-left:2px solid var(--cb-accent);transition:background-color .15s,border-color .15s;}
.dsh-cb-light .dsh-cb-stream-new-btn{border-color:var(--cb-card-line);border-left-color:var(--cb-accent);}
.dsh-cb-stream-new-btn:hover{background:var(--cb-surface-hover);border-color:var(--cb-border-active);border-left-color:var(--cb-accent);}
.dsh-cb-light .dsh-cb-stream-new-btn:hover{border-color:var(--cb-card-line-hover);border-left-color:var(--cb-accent);}
@media (max-width:640px){.dsh-cb-stream-new{left:12px;right:12px;bottom:12px;}.dsh-cb-stream-new-btn{min-height:36px;padding:8px 12px;}}
```

- `border-radius:0` 与 `box-sizing:border-box` 由既有 `.dsh-cb-root *` 统一提供；`:focus-visible` 由既有全局规则提供，无需重复声明。
- 五类线预算核对：仅使用「浅色发丝线」（`--cb-card-line`，1px）与「状态竖线」（`--cb-accent`，2px，与 `.dsh-cb-card-stalled` 等既有状态竖线同类），不新增第六类线；层级靠 `--cb-surface` / `--cb-bg-feed` / `--cb-surface-hover` 底色差与留白承担。

---

## 4. 布局与响应式

| 断点 | 提示行定位 | 按钮尺寸与排版 | 与既有区块的关系 |
|---|---|---|---|
| ≥1024px | `position:fixed; left:16px; right:16px; bottom:16px;` 水平居中 | `min-height:32px; padding:8px 16px; font-size:12px; white-space:nowrap; tabular-nums` | 位于视口底缘中央，不遮挡日志窗最后一行内容（日志区在 `.dsh-cb-body` 内滚动，底部留白 16px）；层级 z-index 40 < 抽屉 50 < 模态 60 |
| 641–1024px | 同上（沿用 16px 外边距） | 同上 | 与 1024px 抽屉断点（360px 宽）互不干扰；提示行不随抽屉变宽 |
| ≤640px | `left:12px; right:12px; bottom:12px;` | `min-height:36px; padding:8px 12px; font-size:12px; white-space:nowrap` | 与 `.dsh-cb-body` 12px 外边距、`.dsh-cb-cols` 单列、100vw 抽屉同档；按钮 `max-width:100%`，中英文最长常见文案（如「↓ 16 new log rows」）在 320px 宽下仍单行完整显示 |

- **对齐与间距比例尺**：外边距 16px / 12px，内边距 8px 16px / 8px 12px，全部取自 4/8/12/16/24/32/48 比例尺；按钮文本左对齐于内部 16px 边距，数字用 `tabular-nums` 保证 N 从 9→16→100 变化时右缘不跳动。
- **不随内容伸缩**：提示行是单行固定高度，不换行、不随日志行数增高，不挤压 `.dsh-cb-header` / `.dsh-cb-body` 的布局流；`pointer-events:none` 的外层保证视口底部其余区域仍可滚动。
- **长数字兜底**：N 为会话内事件条数，正常个位至三位数；若极端值使文案超过容器宽，按钮 `max-width:100%; overflow:hidden; text-overflow:ellipsis` 作为防溢出兜底，不引入第二行。
- **dim 模式**：固定层在 `.dsh-cb-dim-filter` 外，不受 `filter:saturate(.55) brightness(.82)` 影响，位置稳定；颜色通过根上的 `.dsh-cb-dim` token 覆盖自动降饱和，不新增规则。

---

## 5. 动效清单与总开关行为

### 5.1 既有 8 个 keyframes 清单（基线冻结，0 新增）

| # | keyframes | 用途（client.js 1960–1967） | 时长 | 总开关 `motion-off` / `prefers-reduced-motion` 行为 | 本任务变化 |
|---|---|---|---|---|---|
| 1 | `rise` | `.dsh-cb-enter-fast` / 新日志行入场（兼作 `message-enter`，0.2s 上浮） | `0.2s × --cb-motion-scale` | `--cb-motion-scale:0` + `animation:none!important` → 直接出现 | **仅此一项与本任务相关**：可见期新行复用；不可见期缓冲、恢复可见补齐的行标记已见不播动效；旧行移除无退出动效 |
| 2 | `pulse` | 既有强调态 | 既有 | 归零 | 不涉及 |
| 3 | `pulse-dot` | LIVE 状态点 | `1.5s × scale` | 归零 | 不涉及 |
| 4 | `flow` | 卡墙连接线 | `1.2s × scale` | 归零 | 不涉及 |
| 5 | `halo` | 当前阶段卡光晕 | `2.4s × scale` | 归零 | 不涉及 |
| 6 | `logo-run` | Logo 运行条 | `1.2s × scale` | 归零 | 不涉及 |
| 7 | `wave` | 执行中波形 | `1s × scale` | 归零 | 不涉及 |
| 8 | `flash` | 失败/停滞闪变 | `0.6s × scale` | 归零 | 不涉及 |

### 5.2 本任务新增界面的动效决策（克制清单）

| 交互 | 动效决策 | 说明 |
|---|---|---|
| 提示行出现 | **无入场动效** | 遵循原则 8「滚动/文字替换不动效」与订单约束；N≥1 恢复可见时直接挂载 |
| 提示行消失 | **无退出动效** | 点击后直接卸载，同时瞬时滚动 |
| N 数值更新 | **无数字翻转/闪烁** | `tabular-nums` 保证宽度稳定 |
| 点击跳到最新日志 | **无平滑滚动** | `scrollIntoView({ block: "nearest" })` 默认 `behavior:"auto"` |
| 提示行 hover / 焦点 | 仅 `background-color .15s, border-color .15s` | 与 `.dsh-cb-launch-btn` / `.dsh-cb-modal-primary` 同参数；无位移、无缩放、无阴影 |

### 5.3 总开关行为与验证方式

- **开关来源**：顶栏 `⏯` → `viewState.motion` → `writeMotion()` 写 `MOTION_KEY = "cb6-motion"`，并镜像到 `body.motion-off`（client.js 594–600、1774–1781、1839、1954–1957）。
- **双写兜底**：`.dsh-cb-root.motion-off` 与 `body.motion-off` 同时置 `--cb-motion-scale:0`，并对所有后代施加 `animation:none!important;transition:none!important`；`@media (prefers-reduced-motion:reduce)` 施加同等 `animation:none!important;transition:none!important`（自动等效，无需用户手动开关）。
- **逐项归零验证**：①开启 `motion-off` 或系统「减少动态效果」后，可见期新日志行无 `rise` 上浮（直接出现）；②提示行出现/消失无动画；③hover 背景/边框瞬时切换（0ms）；④点击跳转无滚动动画；⑤样式表 `@keyframes` 计数仍为 8。

---

## 6. PRD 需求覆盖矩阵

| PRD 需求 | 本方案落点 | 对应验收标准 |
|---|---|---|
| **F1** 不可见期间未读累计 | §2.1 `logVisible` 判定 + `N += k`（按 seq 去重、不受 15 行上限截断）；可见期新行 N 不变 | A1（k=1、k=16）、A2 |
| **F2** 恢复可见显示提示行 | §2.1 `notified` 态 + §2.2 默认态；N≥1 才挂载、不占 15 行配额、不占 `.dsh-cb-count`；保留至点击清除 | A3、A4、A7、A9 |
| **F3** 点击提示行滚到底并清除 | §2.1 `cleared` 态 + 最新行在前（newest-first）定位说明 + 瞬时滚动；N 归零、行 DOM 不重绘 | A6、A7、A8 |
| **F4** append-only 与行数上限 | §1 层级 + §2.1 缓冲/补齐与 `seenLogSeqs` 纪律 + §5.1 `rise` 0.2s 复用；超 15 行移除最旧无退出动效 | A8、A9、A10 |
| **F5** 双语提示文案 | §2.1 边界 3 + §2.3 无障碍；直接渲染既有 `streamNew` 键，语言切换即时同步，无新增文案键 | A4、A5、A11 |
| **N1/N2/N3/N4** 基线/动效/依赖/可测性 | §3 组件映射与 §3.1 token 表（0 新增 token/依赖/接口）、§5 动效清单（8 keyframes 冻结）、§2.1 状态机（同帧可观察） | A1、A3、A6、A10、A11 |

---

## 7. UI 设计原则 12 条逐条自审（README V6 起强制清单）

| # | 原则 | 自审结论 | 证据 / 说明 |
|---|---|---|---|
| 1 | 双主题强制：完整深浅两套 token 内嵌交付物；浅色=纯白+中性发丝线；深色=noodle 无框语言；颜色从宿主 token 派生 | **通过** | §3.1 完整列出深浅两套 token 与 dim 覆盖，不以"沿用基线"省略；浅色 `--cb-surface:#ffffff` + `--cb-card-line:#e3e3e3` 中性发丝线，深色无框（`--cb-card-line:transparent`）；宿主派生变量原样标注 |
| 2 | 琥珀配额制：琥珀仅用于当前阶段节点+计数徽标、选中控件/▞、执行中动作值；其余一律灰阶 | **通过** | 未读 N 属「计数徽标」语义，仅按钮文字 `--cb-accent-text` + 左侧 2px `--cb-accent` 竖线；其余底色/边框全灰阶，不扩散到日志行或区块标题 |
| 3 | 五类线预算：顶栏长线/卡内分隔线/徽标小线/状态竖线/浅色发丝线 | **通过** | 只复用「浅色发丝线」`--cb-card-line` 与「状态竖线」`--cb-accent` 2px（与既有 `.dsh-cb-card-stalled` 同类）；不新增第六类线，不加阴影/分隔线 |
| 4 | 间距比例尺：4/8/12/16/24/32/48；区块间 24–32、卡内 12–14 | **通过** | 新增规则仅用 8/12/16/32（外边距 16/12、内边距 8px 16px / 8px 12px、min-height 32/36）；未引入比例尺外数值 |
| 5 | 排版纪律：9px 大写 1px 字距小标签 + 18–22px tabular-nums 大数值；基线对齐、右缘对位 | **通过** | 提示行沿用日志终端 `12px` 单行与 `font-variant-numeric:tabular-nums`，不新增小标签/大数值层级；N 变化时数字右缘稳定不抖动。注：min-height 36px 为移动端触控高度而非排版字号 |
| 6 | 状态完整：默认/执行中/停滞/失败/未上场/未知/受阻/暂停/退役/空态——新组件全状态设计，缺一打回 | **通过（含不适用说明）** | §2.2 列出默认、悬停、focus-visible、按下、禁用（N=0 不挂载故不存在）、加载（同步推导不适用）、错误（不新增错误态，沿用既有 `.dsh-cb-empty`/IDLE）、空态（日志空态 `emptyLog` 沿用，N≥1 时提示行仍按 N 显示）；§2.1 覆盖全部交互状态机分支 |
| 7 | 动效语义化：统一弹性曲线 `cubic-bezier(0.16,1,0.3,1)`；附动效清单+总开关行为；`prefers-reduced-motion` 自动等效 | **通过** | §5.1 完整 8 keyframes 清单、§5.2 动效决策、§5.3 总开关与逐项归零验证；新行复用 `rise` 0.2s（继承 `--ease`），提示行本身不动效；系统减少动效自动等效 |
| 8 | 克制清单：主题切换/抽屉开合/回放帧切换/滚动/文字替换不动效 | **通过** | §5.2 明确提示行出现/消失、N 更新、点击跳转均无动效；主题切换仅换 token 无过渡 |
| 9 | 纯数据视图边界：观测不发起模型工作；发起类操作仅用户显式点击 | **通过** | 提示行只读展示 N，点击仅做本页滚动与本地清零，不触发任何投影/RPC/落盘/模型动作；无新增发起入口 |
| 10 | 逻辑分组：区块=大写标签+计数→内容→元信息的统一模式 | **通过** | 提示行定位为视口级瞬时动作提示（§1），不混入「Activity log」区块的「大写标签+计数→内容」结构，`.dsh-cb-section-label` 与 `logCount` 原样保持 |
| 11 | 可读性优先：对比度达标（正文≥4.5:1）、视觉噪音最小、长时间阅读舒适 | **通过** | §3.1 对比度核对：浅色 5.26:1 / hover 5.05:1 / dim 4.55:1，深色 >10:1；单行、无阴影、无角标堆叠，N=0 时零噪音 |
| 12 | 无障碍：aria 角色、键盘等价操作、focus-visible、语义色不靠纯色区分 | **通过** | §2.3：原生 `<button>`、`aria-label`/`title` 复用 `streamNew`、`role="status" aria-live="polite"`、Tab/Enter/Space 等价、继承全局 `2px --cb-accent` focus-visible ring；文案自带 `↓` 与 N 与量词，琥珀非唯一语义载体 |

**总体结论**：12/12 通过，无偏差项；与 V7 F7 基线、PRD A1–A11 及现有组件库完全一致。

---

## 8. 交付说明

- 交付物：本文件（`agent-team/docs/design/collab-board-b001-stream-new.md`），唯一写入文件。
- 覆盖功能需求：F1、F2、F3、F4、F5（及 N1–N4 设计约束），对应验收标准 A1–A11。
- 未附静态 HTML 原型：本次为单行提示增量，§3.1 已内嵌完整双主题 token 层、§3.2 已给出可直接追加到 `STYLE` 的 CSS 配方与 §2.1 状态机，原型不额外新增文件，符合订单「仅写入本 md」的范围约束。
