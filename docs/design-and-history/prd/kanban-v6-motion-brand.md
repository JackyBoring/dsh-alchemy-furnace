# PRD：协作看板 V6 动效与品牌

> 版本：v1.2（2027-01-01）  作者：产品经理  状态：待 lead 审阅 / 提交用户批准
> v1.2 勘误（V6.0.2 定稿对齐，一次交付）：用户认可横向卡墙 + 默认浅色主题——①F0 补"默认浅色主题打开"（A0 同步判据）；②布局从"泳道空间位置对应"回滚为"横向卡墙 + 卡上「推进: X」徽标"（V4.3 泳道口径被用户指令覆盖，设计 md §8.1 有记录）：新增 F13 与 A19（徽标文字逐一比对映射表 + 当前阶段徽标琥珀描边，即 A16 回滚再勘误的判据落点）；③F2/A6 连接线改"卡间 24px SVG 流动线"口径并随卡墙在任何断点保留（原 <640px 行化隐藏条款删除）；④覆盖核对同步。其余零改动。
> v1.1 勘误（范围缺口，与设计侧 V6.0.1 修订同步）：V6.0 原型缺失浅色主题（双主题架构零命中），基线本身有缺陷——新增 F0「双主题基线自包含」与 A0 判据，保证浅色在 V6 交付物中完整存在；§5 引言增加 12 条设计原则强制自审门槛；头部"双主题 token 原样沿用"随之按 F0 口径限定。其余零改动。
> 唯一权威视觉依据：`agent-team/docs/design/collab-board-v6.md`（V6.0 动效与品牌增量方案，浅色缺口由 V6.0.1 修正）；基线为 V5 冻结版（collab-board-v5.md + collab-board-v4.md，布局 A 泳道、五类线纪律沿用；**双主题 token 不适用"原样沿用"——按 F0 要求在 V6 交付物中自包含内嵌并验收**）。比对基准原型：`agent-team/design/collab-board-v6.html`（V6.0.1 修正版）。
> 约束变更前提：**"无 keyframes"约束已由用户本人解除**，动效为正式需求；但必须 token 化、可一键归零、尊重 prefers-reduced-motion（"可控的动"替代"一刀切的不动"）。本 PRD 只定义「用户看到什么、如何判定已生效」，不指定实现方式。

## 1. 背景与目标

看板 V5（一期 10 项 + 二期内联操作与回放）已实施生效，功能语义冻结。V6 在不动泳道体系与数据边界的前提下叠加**动效层与品牌层**：全场仅 7 类共 8 个 keyframes（语义动效，每个动画表达一个状态事实）、品牌 logo（顶栏 + favicon）、动效总开关。目标：看板从静态仪表升级为「活的控制台」——数据在流、看板活着、有新条目、数值变了都能被一眼感知，同时任一时刻可一键归零、对减弱动效用户自动等效。

## 2. 用户故事

- 作为盯流水线的用户，我想看到泳道连接线里的数据在流动、且当前段流速更快呈琥珀色，以便一眼知道推进发生在哪里。
- 作为发起多 Agent 协作的用户，我想通过 LIVE 徽标与当前列呼吸点确认看板活着、会话无数据时看到 IDLE，以便区分「正常运行」与「没有数据」。
- 作为发起多 Agent 协作的用户，我想让新出现的列/卡/日志行有阶梯入场、数值变化时闪一下琥珀，以便不漏看增量而不用逐格比对。
- 作为发起多 Agent 协作的用户，我想让当前阶段列的 Agent 卡带琥珀光环、停滞卡显示思考波，以便焦点与等待一眼可辨；失败卡不闪烁，避免警报焦虑。
- 作为长时间开着的用户，我想一键关闭全部动效且系统尊重 prefers-reduced-motion，以便需要时看板回到完全静态且无布局位移。
- 作为用户，我想看板有自己的 logo（顶栏 + 浏览器标签 favicon），以便在多个标签页间认出协作看板。

## 3. 功能需求

> 编号沿用设计 §1–§4 结构。keyframes 名称与周期以设计 §3 总表为唯一口径（原型中 wave 实现名为 waveD，属命名差异不作为判据）；所有 duration 均乘 `--cb-motion-scale`。

**F1 动效 token 层与总开关**：定义 `--cb-motion-scale`（默认 1；`body.motion-off` 下为 0）与统一曲线 `--ease`（cubic-bezier(0.16,1,0.3,1)）；所有 animation-duration 写为 `calc(<dur> * var(--cb-motion-scale))`；顶栏 ◐ 旁新增 ⏯ toggle（默认开），关闭 = `body.motion-off` 且 `*{animation:none!important;transition:none!important}` 兜底斩断循环动画——**倍率缩零与 none 兜底两者都写，不得只写其一**；开关状态进 localStorage 持久化（键 `cb6-motion`，V5 P5 记忆表新增一行）。

**F2 流水线流动**：卡间 24px 连接（横向卡墙布局，V6.0.2）改为内联 SVG 线（stroke-dasharray 4 4），`flow` 动画 stroke-dashoffset → −16、1.2s linear infinite，虚线匀速前移；已走完段绿色（opacity .4）、未走段灰；**当前阶段→下一阶段的连接线加速至 0.6s 并改琥珀色**（琥珀配额新增例外）；需求列与机动列的连接线静止；连接线随卡间槽位在任何断点保留（<640px 仅缩卡宽不转竖，v1.2 随卡墙布局修订）。

**F3 呼吸系统**：当前列（琥珀列）列头状态点 `pulse` 2s infinite（opacity .5↔1）；顶栏时间左侧 `● LIVE` 徽标（绿点 `pulse-dot` 1.5s + 9px 大写 LIVE），会话无数据/回放模式下变灰静止为 `● IDLE`；**失败/停滞状态点不呼吸**（警示保持静态，呼吸只属于正常运行语义）。

**F4 入场系统**：泳道列 `rise`（opacity 0+translateY(8px)→0，0.3s，--ease）阶梯入场，第 i 列延迟 i×30ms，列内 Agent 卡按列内序号再叠加 i×30ms；任务卡/日志行 `message-enter` 0.2s 上浮、日志行按行序 20ms 递增；**仅对首屏与「新出现」的行播放入场，轮询刷新不重放**（配合 V5 P5 状态记忆）；抽屉内容打开即时呈现、不入场（克制清单）。

**F5 数值闪变**：累计条 Tokens In/Out 与卡内上下文大数值在两次轮询间发生变化时加 `.flash` 600ms（首帧琥珀文字+accent-subtle 底衬，过渡回正文色），600ms 后移除；停滞/失败值只闪形态不变色；同一数值连续变化重置计时重播；motion-off 下 class 照加但动画为 none（无副作用）。

**F6 卡片环绕光晕**：当前阶段列内 Agent 卡 `halo` 2.4s infinite（box-shadow 0→0 0 8px 2px accent-dim 呼吸，"焦点在此"），与 rise 合并声明（halo 延迟随入场）；hover 所有卡 `transform:scale(1.01)`（transform .15s --ease 过渡）+ 静态辉光 accent-dim，当前列卡 hover 仅缩放（辉光由 halo 接管，避免双重叠加）；光晕只用琥珀 accent-dim，**警示卡不加红色光晕**（保持左竖线语言）。

**F7 思考波**：停滞 Agent 卡健康字旁显示三点缩放波（scaleY .4↔1，三点延迟错开 0/.15/.3s，1s 循环，黄色）——"卡住了但系统还在等"；恢复或失败后移除。

**F8 Logo（品牌）**：20×20 几何标识——1px 直角外框（currentColor）+ 内部三条 3px 宽琥珀竖条（高度 6/10/14 阶梯 = 三列泳道"满/半/起"），负空间即背景色，深浅主题自动适配（currentColor+token，无两套资源）；顶栏以 logo 替换原 `▞` 字符标记（20×20 与标题基线对齐）；静止态（无数据/回放/动效关）三条全亮无动画；运行态 `logo-run` 1.2s infinite 三条以 0/.4s/.8s 错相轮流点亮（opacity .25↔1）；同一 SVG 以 data-URI 内联为 favicon（静止态深色版）；装饰性 SVG `aria-hidden`。

**F9 动效可达性**：`prefers-reduced-motion: reduce` 下全局等效 motion-off（与手动开关独立叠加，任一生效即静）；关闭后入场元素直接呈终态（rise 为 both 填充）、LIVE 徽标变静止绿点、logo 回静止态。

**F10 克制清单（不动的位置）**：以下位置无动画——主题切换、抽屉开合（P2 即时呈现保持）、折叠列展开（即时）、回放帧切换、滚动、文字内容替换（除 F5 数值闪变）。

**F0 双主题基线自包含（v1.1 新增，置顶于全部动效项）**：V6 交付物（原型与实现）必须**内嵌**完整深浅两套 token 调色板（`.dsh-cb-dark`/`.dsh-cb-light` 双主题架构 + 主题切换），不得以"沿用基线"为由省略主题层——本条因 V6.0 原型浅色层整体缺失而设。浅色 = 宿主纯白锚定 + 中性灰全组 + 1px 发丝线**强制条款**（#e3e3e3，hover 加深 #d6d6d6）；深色 = noodle 无框语言（发丝线 transparent，分层靠底色三档）；颜色从宿主 `--dsw-alias-*` token 派生；**原型与实现默认浅色主题打开**（用户核心审美场景，v1.2 追加）。

**F13 横向卡墙布局（v1.2 新增，V6.0.2 定稿）**：布局从 V4.3 的"泳道空间位置对应"改回**横向卡墙**——全部 Agent 卡按阶段归属在一条水平带 nowrap 排开，**任何断点不转竖**（<640px 仅缩卡宽不转方向）；阶段↔Agent 对应由卡上「推进: X」阶段徽标表达（取代泳道空间位置对应，V4.3 口径被用户指令覆盖，设计 md §8.1 有记录）；已完成阶段折叠为卡级竖条（沿用 V5 P1 的 44px 竖条形态与警示竖线）；卡间 24px SVG 流动线保留（F2）。

## 4. 非功能需求

- N1 motion-off 归零完整性：关闭后全板 0 个元素有生效中的 animation/transition（getComputedStyle 抽查为 none），且**无布局位移**（关闭前后截图逐像素或关键元素 boundingRect 比对，rise 为 both 填充保证终态即常态位置）。
- N2 reduced-motion 等效：`prefers-reduced-motion: reduce` 环境下行为与 motion-off 完全一致（同一 A 清单复核），两开关独立叠加。
- N3 性能：动画只作用于 opacity/transform/box-shadow/stroke-dashoffset 等不触发 reflow 的属性（无 width/height/top/left 动画），滚动与轮询重渲染期间无 layout thrash；循环动画仅 6 个周期定义，阶梯入场仅首屏一次。
- N4 双主题与 token 纪律：logo/流动线/光晕全部走 token（currentColor + accent-dim），无两套资源；新动效色不引入新色值（琥珀例外见 A12）。
- N5 无外部依赖：动效全部 keyframes + token 实现，不引入动画库；不加载外部字体或资源。
- N6 V5 语义冻结：V6 不改变 V5 一期/二期任何功能语义与数据边界（抽屉、回放、内联操作行为不变，仅叠加动效层）。

## 5. 验收标准清单

> 判定方式标注 [工具]/[目检]/[人工]。keyframes 存在性用 bundle/注入样式检索，duration 断言用 getComputedStyle 读取 animation-duration/animation-name。
>
> **设计交付强制自审门槛**：按编制 README「UI 设计原则（V6 起为设计交付的强制自审清单）」12 条逐条自审（通过/偏差）随交付说明提交，lead 按同清单复核；本 PRD A 清单为其主要复核锚点（A0 对应第 1 条双主题强制，A1 对应第 7 条动效语义化+总开关行为，A16 对应第 8 条克制清单）。

| # | 验收标准 | 对应 | 判定方式 |
|---|---------|------|---------|
| A0 | **双主题完整性**：交付物内嵌 `.dsh-cb-dark`/`.dsh-cb-light` 两套完整 token 组且主题可切换；浅色下 computed style 断言——页面底 #ffffff（宿主纯白）、卡底纯白 + 1px 发丝线 #e3e3e3、卡 hover 底 #f7f7f7（线加深 #d6d6d6）、日志底 #f2f2f2；深色下上述发丝线 computed 为 transparent（无框语言，分层靠底色）；切换宿主主题后两组断言分别通过；动效新元素（竖条/抽屉/chip/累计卡/趋势线/回放条/logo）在浅色下均带发丝线、深色下无框 | F0 | [工具] 切换宿主主题各一次，DevTools 断言上述 computed background-color/border-color；grep 交付物确认两套 token 组内嵌而非引用基线 |
| A1 | 样式内恰好存在 8 个 keyframes：rise、message-enter、pulse、pulse-dot、flow、halo、logo-run、wave（原型名 waveD 等价）、flash；全场无第 9 个 keyframes；每个 animation-duration 均为 `calc(<dur>*var(--cb-motion-scale))` 形式 | F1 | [工具] bundle 注入样式 grep `@keyframes` 计数=8 并逐一核名；抽查任一动画元素 computed animation-duration 含 calc 形式 |
| A2 | 顶栏 ⏯ toggle 默认开；点击后 body 含 `motion-off` class 且 `--cb-motion-scale` computed 值为 0；样式同时存在 `animation:none!important` 与 `transition:none!important` 兜底规则（倍率与 none 双写）；刷新页面后开关状态保持（localStorage `cb6-motion`） | F1 | [工具] 点击 toggle 后读 body class/CSS 变量；grep 兜底规则；刷新复验 |
| A3 | **动效关归零**：开启 motion-off 后，抽查 10 类元素（泳道列、Agent 卡、列头点、LIVE 点、logo 竖条、连接线、思考波、累计卡、任务卡、日志行）的 computed animation-name 与 transition 均为 none；入场元素直接呈终态位置可见；LIVE 变静止绿点、logo 三条全亮 | F1, F9 | [工具] motion-off 下逐元素 getComputedStyle 断言 animation/transition=none |
| A4 | **motion-off 无布局位移**：同一视口下开关动效前后截图比对（或关键元素 boundingRect 比对），版面无任何位移；内容与 V5 版完全一致 | N1 | [工具+人工] 前后截图逐像素/rect 比对 |
| A5 | **prefers-reduced-motion 等效**：模拟 reduce 环境下（不点开关）A3 的 10 类元素同样 animation/transition=none、logo 静止、入场即终态；再手动开 motion-off 与 reduce 叠加行为一致（任一生效即静） | F9, N2 | [工具] DevTools rendering 面板模拟 prefers-reduced-motion 后重复 A3 断言 |
| A6 | 卡间连接线为内联 SVG 虚线（dasharray 4 4）且应用 flow 动画 1.2s linear infinite；已走完段绿色 opacity .4、未走段灰（border-active）；当前阶段→下一阶段连接线为琥珀色且 duration 0.6s（其余 1.2s）；需求列/机动列连接线无动画；任何断点连接线保留（<640px 仅缩卡宽不转竖） | F2 | [工具+目检] DevTools 逐段读 stroke 色、stroke-dasharray、computed animation-duration |
| A7 | 呼吸系统：当前列列头点 pulse 2s infinite；顶栏 `● LIVE` 绿点 pulse-dot 1.5s + 9px 大写 LIVE；空数据/回放模式下徽标变灰静止显示 `● IDLE`；失败卡与停滞卡的状态点无 animation（警示不呼吸） | F3 | [工具+目检] 读三点 computed animation-name/duration；构造失败/停滞/空数据用例验证静态 |
| A8 | 入场系统：刷新页面后泳道列按列序 30ms 阶梯 rise 入场（0.3s）、列内卡按列内序再叠加 30ms；任务卡/日志行 message-enter 0.2s、日志行按行序 20ms 递增；**轮询重渲染后既有行不重放入场**（computed animation 无重启），仅新出现行播动画；抽屉打开即时呈现无入场动画 | F4, F10 | [人工+工具] 刷新观察阶梯时序；轮询期间用 DevTools 监听 animationstart 数量；开抽屉验无动画 |
| A9 | 数值闪变：模拟两次轮询间 Tokens In/Out 或卡内大数值变化，元素加 flash 600ms（首帧琥珀文字+accent-subtle 底衬、回到正文色）后 class 移除；连续变化重播；停滞/失败卡数值闪变时颜色不变仅形态闪；motion-off 下 class 照加但 computed animation 为 none | F5 | [工具] 构造数值变化读 animation-name/时长与首帧色；motion-off 下复查 |
| A10 | 卡片光晕与 hover：当前列内 Agent 卡有 halo 2.4s infinite（box-shadow 0→0 0 8px 2px accent-dim）；所有卡 hover 时 computed transform 为 scale(1.01)（transition transform .15s）；当前列卡 hover 不叠加静态辉光（仅缩放）；非当前列卡无 halo；警示卡无红色 box-shadow 动画 | F6 | [工具] 读当前列卡/普通卡/警示卡 hover 前后 computed animation、transform、box-shadow |
| A11 | 思考波：停滞卡健康字旁出现三点波（黄色，scaleY .4↔1，1s 循环，三点 delay 0/.15/.3s）；该 Agent 恢复正常或转失败后波消失 | F7 | [工具+目检] 构造停滞→恢复用例观察出现与移除；读三点 delay |
| A12 | **琥珀配额不破坏**：全板琥珀使用点 = v4/v5 既有配额 + 本版唯一新增例外「当前段流动连接线」（含光晕 halo/hover 辉光的 accent-dim 与 logo 竖条、flash 琥珀均为已配额项的动效表达）；日志角色名、徽标、普通数值仍灰阶；警示光晕、思考波用黄不侵入琥珀配额口径 | F2, F6, N4 | [工具+目检] 遍历 DOM 收集琥珀色使用点清单，逐一对照 v4 §5 + 本版例外 |
| A13 | Logo 顶栏渲染：顶栏为 20×20 SVG logo（直角外框 currentColor + 三条琥珀竖条高 6/10/14），替换原 `▞` 字符标记，与标题基线对齐；深浅主题下框与负空间自动适配（无两套资源）；SVG 带 aria-hidden、语义由标题文本承载 | F8 | [工具+目检] 检查顶栏 DOM 结构与 computed 色；切主题复查 |
| A14 | Logo favicon：页面 head 存在 `rel="icon"` 且 href 为同一 logo 的 SVG data-URI（静止态深色版）；浏览器标签页图标与顶栏 logo 几何一致 | F8 | [工具] 读 head link 标签解码 data-URI 比对几何 |
| A15 | Logo 运行态：有数据且动效开时三条竖条 logo-run 1.2s infinite、错相 0/.4s/.8s 轮流点亮（opacity .25↔1）；无数据/回放/motion-off 下三条全亮静止 | F8 | [工具] 读三条竖条 computed animation-name/duration/delay；切空数据与 motion-off 复验静止 |
| A16 | 克制清单逐项验证：主题切换、折叠列展开、回放帧切换、滚动、抽屉开合五处均无动画（computed transition/animation 为 none 或即时切换）；文字内容替换除 F5 闪变外无动画 | F10 | [工具+目检] 逐一操作五类交互并读 computed |
| A17 | 性能：动画属性白名单核查——全部 keyframes 仅含 opacity/transform/box-shadow/stroke-dashoffset（无 width/height/top/left/margin 动画）；长会话滚动与轮询期间 Performance 面板无持续 layout/recalc 风暴；循环动画种类 ≤6 个周期 | N3 | [工具] grep keyframes 内容逐帧核对属性；Performance 录制滚动 10s 复核 |
| A18 | **V5 语义回归**：V6 交付后 V5 验收关键项抽查不回退——抽屉开合与内容、完成列折叠、聚合区、回放条、内联操作、趋势线、状态记忆（含新增 motion 开关键）行为与 V5 验收一致；motion 开关状态并入 V5 P5 记忆表（localStorage） | N6, F1 | [工具+人工] 按 V5 PRD A 清单抽查 8–10 条关键项 |
| A19 | **横向卡墙与阶段徽标（A16 回滚再勘误，V6.0.2）**：全部 Agent 卡在一条水平带 nowrap 排开（溢出横向滚动而非换行/转竖），<640px 仅缩卡宽不转方向；各卡角色行含「推进: <阶段>」徽标，六张卡徽标文字逐一符合固定映射（产品经理→PRD、UI 设计师→设计、开发工程师→开发、测试工程师→测试、评审员→评审、主管→交付）；当前阶段徽标描边为琥珀、其余灰阶；已完成阶段折叠为卡级竖条（44px，含警示竖线） | F13 | [工具+目检] DevTools 验容器 nowrap/横向溢出与窄屏缩宽；逐一读六张卡徽标文字比对映射表；读当前阶段徽标 border-color 为琥珀值；构造已完成阶段验竖条 |

覆盖核对：F0→A0；F1→A1、A2、A3；F2→A6、A12；F3→A7；F4→A8；F5→A9；F6→A10、A12；F7→A11；F8→A13、A14、A15；F9→A5；F10→A8、A16；F13→A19；N1→A4；N3→A17；N6→A18。每条功能需求至少对应一条验收标准。

## 6. 范围外

1. 不改 V5 一期/二期任何功能语义与数据边界（抽屉、回放、内联操作、折叠、聚合、记忆等行为冻结，仅叠加动效层）。
2. 不新增数据依赖：全部动效由既有投影/事件窗口驱动，不新增投影字段、不新增 RPC、不落盘任何动效数据。
3. 不做设计 §5 的编制方法项：plan_id 唯一活跃派活约束、复盘（reflector）角色、Agent 卡显示 plan 名、隐式"复盘"泳道节点——均由 lead 回写编制，不属于看板本期范围。
4. 不新增第 9 个 keyframes；不为一处交互新开动画（"少而复用"铁律）。
5. 不做动效强度分档/自定义倍率 UI（总开关只有开/关两态）。
6. 不引入动画库或外部资源（Web Animations API、lottie 等均不用）。
7. 不在本 PRD 内规定实现细节（类名、SVG 具体坐标、动画合成方式由开发决定；keyframes 命名以设计 §3 为准）。
