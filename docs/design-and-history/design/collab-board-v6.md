# 多 Agent 协作看板 V6.0 · 动效与品牌设计方案(增量)

> 增量文档:基线 = V5 冻结版(`collab-board-v5.md` + bundle/client.js)。布局 A 泳道、双主题 token 表、五类线纪律、状态清单、抽屉/折叠/聚合等交互**原样沿用**,本文只写动效层与品牌层。
> 配套原型:`agent-team/design/collab-board-v6.html`(动效全部真实可演示;右上角含 动效开/关 预览开关)。
> 约束变更说明:**"无 keyframes"约束由用户本人解除**,动效为正式需求;但动效必须 token 化、可一键归零、尊重 prefers-reduced-motion——"可控的动"替代"一刀切的不动"。

## 0. 动效哲学(继承 noodle)

- **少而复用**:全场只定义 7 个 keyframes,不为一处交互新开动画;
- **统一曲线**:一切入场/位移用 `cubic-bezier(0.16,1,0.3,1)`(--ease);循环类用线性或 opacity 呼吸;
- **语义动效**:每个动画表达一个状态事实(数据在流、看板活着、有新条目、数值变了),没有纯装饰动效;
- **克制清单**:以下位置明确**不动**——主题切换、抽屉开合(P2 即时呈现保持)、折叠列展开(即时)、回放帧切换、滚动、文字内容替换(除数值闪变)。

## 1. 动效 token 层

| Token | 默认 | 说明 |
|-------|------|------|
| `--cb-motion-scale` | `1` | 全局动效倍率;`body.motion-off` 下为 `0` |
| `--ease` | `cubic-bezier(0.16,1,0.3,1)` | 统一弹性曲线 |
| 时长 | `calc(<dur> * var(--cb-motion-scale))` | 所有 animation-duration 都乘倍率,缩到 0 即静止 |
| 循环时长 | pulse 2s / pulse-dot 1.5s / flow 1.2s / halo 2.4s / logo-run 1.2s / wave 1s | 全场循环类仅此 6 个周期 |

- **总开关(动效项 7)**:顶栏 ◐ 旁新增 ⏯ toggle(默认开);关闭 = `body.motion-off` → `--cb-motion-scale:0` + `*{animation:none!important;transition:none!important}`(0s×infinite 的循环动画也要靠 none 兜底斩断);状态进 localStorage(V5 P5 记忆表新增一行)。
- **prefers-reduced-motion**:media query 自动等效 motion-off,与手动开关独立叠加。
- 实现侧注意:`--cb-motion-scale:0` 时 `calc(0s)` 仍会注册动画帧,必须配合 `animation:none` 兜底;两者都写,不得只写其一。

## 2. 动效清单(7 项设计)

### 2.1 流水线流动(泳道连接线 SVG)

- 泳道列间 24px 连接改内联 SVG `<line>`:`stroke-dasharray:4 4`,`@keyframes flow{to{stroke-dashoffset:-16}}`,1.2s linear infinite——虚线匀速前移 = 数据沿管道流动。
- 线色:已走完段 `--green`(opacity .4)、未走段 `--border-active`;**当前阶段→下一阶段的连接线加速**(0.6s)并改琥珀色——流速差直接表达"正在推进"。
- 需求列(无 Agent)与机动列的连接线静止不动画;窄屏行化模式(<640px)连接线隐藏(v4 §8.1)。

### 2.2 呼吸系统

- 当前列(琥珀列)列头状态点:`pulse` 2s infinite(opacity .5→1)——"这里正活着"。
- LoopState 式存活徽标:顶栏时间左侧 `● LIVE` 小徽标(绿点 pulse-dot 1.5s + 9px 大写 LIVE);会话无数据/回放模式下变灰静止(`● IDLE`)。
- 失败/停滞不呼吸:警示状态点保持静态(呼吸只属于"正常运行"语义,避免警报闪烁焦虑)。

### 2.3 入场系统

- 泳道列:`rise`(opacity 0+translateY(8px)→0,0.3s,--ease)阶梯入场,第 i 列延迟 i×30ms;列内 Agent 卡按列内序号再叠加 i×30ms。
- 任务卡/日志行:`message-enter` 0.2s 上浮,日志行按行序 20ms 递增(仅首屏入场,轮询刷新不重放入场——配合 V5 P5 状态记忆,只对"新出现"的行播动画)。
- 抽屉内容:打开即时呈现,不入场(克制清单)。

### 2.4 数值闪变(MetricCard flash)

- 触发:累计条 Tokens In/Out、卡内上下文大数值在两次轮询间**发生变化**时,加 `.flash` 600ms(`@keyframes flash`:首帧文字转琥珀+底衬 accent-subtle,过渡回正文色);600ms 后移除 class。
- 停滞/失败值不变色只闪形态;同一数值连续变化时重置计时重播;motion-off 下 class 照加但动画 none(无副作用)。
- 原型演示:累计条每 3s 模拟一次轮询变化触发闪变。

### 2.5 卡片环绕光晕
- 当前阶段列内的 Agent 卡:`halo` 2.4s infinite——box-shadow `0 0 0 0 → 0 0 8px 2px var(--accent-dim)` 呼吸,外圈光环 = "焦点在此";与入场动画合并声明(`animation: rise .3s both, halo 2.4s .3s infinite`)。
- hover:所有卡 `transform:scale(1.01)`(transition transform .15s --ease)+ 静态辉光 `0 0 8px var(--accent-dim)`;当前列卡的 hover 辉光由 halo 动画接管(hover 只缩放),避免双重叠加。
- 光晕只用 accent-dim(琥珀),警示卡保持左竖线语言不加红色光晕。

### 2.6 思考波(复用 noodle thinking-wave)
- 停滞 Agent 卡健康字旁:三点缩放波(scaleY .4→1,延迟错开 0/.15/.3s,1s 循环,黄色)——"它卡住了但系统还在等";恢复/失败后移除。

### 2.7 Logo(V6 品牌)

- **几何**:基于现有 PanelIcon 三竖条泳道图形重构为 20×20 标识——外框 1px 直角矩形(currentColor,呼应五类线的框语义),内部三条竖条宽度 3px、高度 6/10/14px 阶梯(= 三列泳道的"满/半/起"状态),琥珀 `--accent` 填充;负空间即背景色,深浅主题自动适配(currentColor + token,无需两套图)。
- **静止态**(会话无数据/回放/动效关):三条全亮,无动画。
- **运行态**:`logo-run` 1.2s infinite,三条以 0/.4s/.8s 错相轮流点亮(opacity .25↔1)——"流水线在跑";恰与泳道连接线流速互文。
- **语义/favicon**:同一 SVG 以 data-URI 内联为 favicon(静止态深色版);顶栏替换原 `▞` 字符标记,尺寸 20×20 与标题基线对齐。
- 无障碍:装饰性 SVG `aria-hidden`,标题文本承载语义。

## 3. keyframes 总表(全场复用,不新增)

| 名称 | 定义 | 用途 | 周期 |
|------|------|------|------|
| `rise` / `message-enter` | opacity 0+translateY(8px)→0 | 列/卡/任务/日志入场 | 0.2–0.3s 单次 |
| `pulse` | opacity .5↔1 | 当前列点呼吸 | 2s infinite |
| `pulse-dot` | opacity .3↔1 | LIVE 徽标 | 1.5s infinite |
| `flow` | stroke-dashoffset → -16 | 泳道连接线流动 | 1.2s / 0.6s infinite |
| `halo` | box-shadow 0→8px accent-dim | 当前列卡光环 | 2.4s infinite |
| `logo-run` | opacity .25↔1 错相 | logo 三条轮流点亮 | 1.2s infinite |
| `wave` | scaleY .4↔1 错相 | 停滞思考波 | 1s infinite |
| `flash` | 琥珀文字+底衬→正文 | 数值变化 | 0.6s 单次 |

## 4. 动效开关与可达性

- 手动:顶栏 ⏯(默认开)→ `body.motion-off`;记忆进 localStorage(`cb6-motion`);关闭后:所有动画/过渡归零,入场元素直接终态(rise 为 both 填充,none 时直接可见),LIVE 徽标变静止绿点,logo 回静止态。
- 自动:`@media (prefers-reduced-motion: reduce)` 全局等效;两开关独立,任一生效即静。
- 验收:动效关→0 个元素有 animation/transition(可用 getComputedStyle 抽查);开→上述 8 类动效可见且节奏与 token 表一致。

## 5. 方法吸收(抄送 lead 回写编制)

### 5.1 「One Plan at a Time」调度铁律(noodle .agents/skills)
- 规则:任一 Agent 任一时刻只持有一个活跃 Plan;新计划必须显式终结旧计划(完成/废弃)才能开始。落点:lead 的派活模板加一条硬约束(订单字段 plan_id 唯一活跃),看板可在 Agent 卡显示当前 plan 名(二期数据位,本期不做 UI)。
### 5.2 元认知技能定位(brain / meditate / reflect / refine)
- 定位:brain=无头风暴槽、meditate=长任务前静置对齐、reflect=阶段末回看证据、refine=小步修边。四者是同一"复盘"能力的四档强度。
- **建议编制增加「复盘(reflector)」角色或技能**:触发点=阶段完成/验收返工≥2 轮/流水线交付前;产出=回看证据清单+下一步修正项,直接喂给下一阶段。对应看板侧:泳道可新增隐式"复盘"节点(不占 7 阶段,归机动列展示)。
### 5.3 frontend-design / interaction-design 技能要点(并入 ui-designer 角色规范)
- 已并入本方案实践的三条:①动效=状态语义,先答"这个动画解释了什么事实"再谈好看;②交互层级:常驻信息→悬停细节→点击展开,卡面密度受"决策必需"约束(V5 P10 已落地);③一切时序变化必须可关(动效总开关即此原则的产品化)。建议 SKILL.md 的"输出物"节补一条:涉及动效的设计必须附「动效清单+总开关行为」。

## 6. 约束复核

- 动效全部 keyframes + `--cb-motion-scale` token 化;motion-off 与 prefers-reduced-motion 双通道归零;
- 双主题:logo/流动线/光晕全部走 token(currentColor + accent-dim),无两套资源;
- 布局 A 泳道定稿不动摇:连接线是列间既有 24px 槽位的替换,无结构改动;
- 无外部依赖;不改源码;未执行终端命令;基线 V5 冻结版,本文为纯增量。
- 原型演示项:流动线(当前段加速)、呼吸点、LIVE 徽标、阶梯入场(刷新页面可见)、数值闪变(3s 模拟)、当前卡光环、hover 缩放、logo 运行态、思考波(停滞卡)、动效开关全停。

> V6.0.1 修复记录:①原型双主题架构迁移至 `.dsh-cb-dark` / `.dsh-cb-light` 两套 `--cb-*` 调色板类(自 v4/v5 token 表搬运,主题切换按钮切类,`<body>` 默认 dark);②新增 §7 12 条设计原则自审表(交付门禁)。8 个 keyframes 动效清单不变。

## 7. 12 条设计原则自审表(V6.0.1 交付门禁)

| # | 原则 | 自审要点 | 结论 |
|---|------|----------|------|
| 1 | 布局 A 泳道定稿不动摇 | 泳道列结构、7+1 阶段、折叠列(V5 P1)未改;连接线只是列间既有 24px 槽位的替换 | 通过 |
| 2 | 双主题架构完整 | 原型内嵌 `.dsh-cb-dark` / `.dsh-cb-light` 两套 `--cb-*` 调色板(自 v4/v5 token 表搬运),`<body>` 默认挂 dark 类,主题切换按钮切类;**偏差记录:V6.0 初版误用 `body.light` 实现未走 dsh-cb 类名,核验不通过后本版已修正(dark 17 处/light 7 处命中,旧类名清零)** | 通过(偏差已修正) |
| 3 | 浅色锚定纯白 + 中性发丝线 | 浅色表(#ffffff 页/卡、#e3e3e3 发丝线)自 V4.3 定稿原样搬运;发丝线覆盖新增卡片件(logo 无框、连接线为线件非卡片件) | 通过 |
| 4 | 五类线纪律 | 新增视觉件无一越线:logo 外框属"语义小线"、流动线是既有连接件的替换、光环为 box-shadow 非边框 | 通过 |
| 5 | 琥珀配额制 | 动效新增的琥珀使用全部落在既有三配额内:流动加速线/当前列/光环=「当前阶段」,flash=「数值变化反馈」;未新增第四类 | 通过 |
| 6 | 阶段即 Agent 固定映射 | 呼吸点/流动加速/光环全部由列态与映射驱动,未引入动态推断;「评审员/主管」口径保持 | 通过 |
| 7 | 纯数据视图边界 | 动效只渲染状态事实,不发起任何工作;抽屉仍是只读;操作按钮仍留二期 | 通过 |
| 8 | 状态记忆完整 | 新增 `cb6-motion`(动效开关)进 localStorage;抽屉/折叠列记忆沿用 V5 P5;入场动画仅首屏播,轮询重渲染不重放 | 通过 |
| 9 | 动效 token 化 | 全部 animation-duration = `calc(<dur> * var(--cb-motion-scale))`,8 个 keyframes 复用全场不新增 | 通过 |
| 10 | 动效总开关 + prefers-reduced-motion | `body.motion-off` 双保险(scale=0 + animation/transition none 兜底),localStorage 记忆;media query 自动等效;两者独立叠加 | 通过 |
| 11 | 无外部依赖 | favicon 为 data-URI 内联 SVG;无字体/CDN/图片外链;原型单文件自包含 | 通过 |
| 12 | 克制清单(无装饰动画) | 8 个 keyframes 均表达状态事实(流动/活着/入场/变化/焦点/思考);明确不动的位置成文(§0):主题切换、抽屉开合、折叠列展开、回放帧、滚动、文字替换 | 通过 |

> 自审结论:12/12 通过,其中第 2 条为「偏差→已修正」——修正动作即本版 V6.0.1 的双主题类名迁移(见偏差记录)。8 个 keyframes 动效清单(md §3 总表)在本版保持不变。

## 8. V6.0.2 修复记录(用户验收反馈,两项)

### 8.1 卡片排布回归横向(取舍说明)

- 用户反馈:卡片竖向堆叠看着不对,要 V4.2.2 的横向排布;窄屏也不许转竖。两个候选实现:
  - 方案① 泳道横向铺开、每列一卡:结构最接近 V4.3,但**多卡同列(测试列 2 张卡)时必然退化为列内纵向堆叠**,与"纵向堆叠不允许"直接冲突;且列宽收紧到 ~200px 会挤压仪表卡三段结构。
  - 方案② **横向卡墙(已选定)**:全部卡在一条水平带从左到右排开(flex nowrap + 横向滚动,任何断点不转竖),阶段对应关系回退到**卡上阶段徽标**(v4.1 已验证的语言,徽标 `.now` 琥珀描边=当前阶段);已完成卡折叠(V5 P1)改为**卡级竖条**(✓+竖排角色名+耗时,hover/点击展开,仍在同一水平带);多卡同阶段=相邻两张同徽标卡,天然横向。
- 取舍结论:②唯一同时满足"横向单行 + 多卡并存 + 折叠保留"的方案;代价是泳道列容器语义让位——流动连接线改为卡间 24px SVG 连接线(动效项①完整保留,当前段加速不变);光晕(halo)改挂在当前阶段卡(now-card)上。此变更**由用户指令覆盖 V4.3 泳道定稿**,记录在案。
- <640px 断点:删除"泳道行化"规则;卡墙保持横向滚动,仅缩卡宽 232→200、大数值 22→18、页面 padding;方向永不转竖。原行化规则移除(手持场景横向滚动即合法形态)。

### 8.2 浅色默认 + 主题切换自验声明

- 原型 `<body>` 默认挂 `dsh-cb-light`(用户核心审美场景);演示条主题组带文字标签「主题:浅色/深色」(11px 加粗 on 态琥珀描边),置于演示条首位。
- 自验方式声明:本会话无浏览器控制可用,采用**静态逐规则核对**:①全文件 grep 颜色字面量,非 token 定义的硬编码色 0 处(唯一发现 #overlay 遮罩 rgba(0,0,0,.5) 已 token 化为 `--overlay`,深浅各设值);②逐选择器核对——所有组件颜色规则均引用 `--cb-*`/`--overlay`/`currentColor`(logo frame 用 text-2 token、favicon data-URI 内 %23f5c518 为主题无关品牌标识别色,amber 在两主题均为品牌色);③切换按钮 JS 仅增删 `dsh-cb-dark`/`dsh-cb-light` 两类,token 定义块完整覆盖全部组件选择器(dark 分支 17 处、light 分支 8 处派生选择器),无任何选择器落在两套调色板之外。结论:切到浅色时全部区块(页底/卡/字/点/线/抽屉/遮罩/logo/连接线)均随 token 变色,不存在绕过 token 的硬编码深色。

### 8.3 自审表第 1 条同步修订

- 第 1 条「布局 A 泳道定稿不动摇」按用户指令更新为:「布局 A 的**阶段顺序与状态语义**不变;呈现结构经用户指令由泳道列改为横向卡墙(§8.1 取舍),折叠/徽标/流动等语义件全部保留」→ 通过(用户指令覆盖,记录在案)。其余 11 条不变,总表仍 12/12 通过。