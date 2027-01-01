# 测试报告：B-001 补齐 V7 F7「↓ N 条新日志」提示（kanban-b001-stream-new）

> 执行：tester（对抗性验证，独立复跑 + 自建边界探针）  日期：2027-01-01
> 订单：软件工厂 B-001  Timeline：tree-18c9873dec1614d4 / tasks=verify
> 依据：PRD `docs/prd/kanban-b001-stream-new.md`（A1–A11）、设计方案 `docs/design/collab-board-b001-stream-new.md`、基线报告 `docs/test-reports/kanban-v7-functional.md`（F7 未实现说明，门禁 286/286）

## 0. 最终冻结版本与门禁结论

| 项 | 值 |
|---|---|
| `bundle/client.js` | SHA1 `d11e50fb8c91471ba188c1783f6cd2a90beb82a5`；SHA256 `7e6ee8ef1eb3c1e71f74fadbf3b471a53ee31f935fbf8f96e03ccfee2cbbcbc4`；2536 行 |
| 部署副本 `~/.dsh/profiles/desktop/created-plugins/90e457be-b13d-45ba-a175-a8a9e6b915c6/client.js` | SHA1 `d11e50fb8c91471ba188c1783f6cd2a90beb82a5`（与 bundle 逐字节一致） |
| `tests/render-test.mjs` | SHA1 `b56f6d45cad520f915bcda9fea4a988434a034bb`；1404 行 |
| 复跑命令 | `node .dsh-created-plugins/90e457be-b13d-45ba-a175-a8a9e6b915c6/tests/render-test.mjs` |
| 复跑结果 | `ALL 477 CHECKS PASSED`（477 ✓ / 0 ✗，EXIT=0）；较 V7 基线 286 项净增 191 项 |
| 新增专段 | `V7/F7` 89 + `B1/B2` 22 + `B3/E5` 11 + `B4` 10 + `E1` 7 + `N1` 7 + `N2` 9 + `N3` 9 = 164 项直接覆盖 B-001 新行为；另含外部并发 V10 树级过滤 10 项 |

**总体结论：A1–A11 全部「通过」**（工具层断言 + 对抗性边界探针；真实宿主视觉/滚动/hover 保留见「覆盖缺口与手动验证建议」）。最终冻结版本已收敛 reviewer 第 1 轮 B1–B4/E1、第 2 轮 N1–N3 阻塞及外部并发 V10 主题/P1 变更，门禁 477/477 全绿，无未解释失败。开发最初交付说明中「新增 90 项断言」与实际净增 191 项不符，属统计口径偏差，不影响门禁结论。

## 1. A1–A11 结论表（逐条状态 + 证据）

所有命令均在工作目录 `/Users/cbc/WorkDev/devops-projects` 执行；公共门禁命令记为 `CMD_TEST = node .dsh-created-plugins/90e457be-b13d-45ba-a175-a8a9e6b915c6/tests/render-test.mjs`。对抗性探针通过 `node --input-type=module` 在内存中复用 `render-test.mjs` 前置 harness（不写任何文件、不修改测试或业务代码），直接驱动 `io.instances[0].trigger(...)` / `stream.inject(k)` / `pushRaw(...)` / `setLocale(...)` / `rerenderNow()` / `click(...)`。

| # | 结论 | 证据（命令与输出摘录） |
|---|---|---|
| **A1** 隐藏期累计 k=1/16，N 不被 15 行上限截断 | **通过** | `CMD_TEST`：`✓ F7/A1: hidden period never mounts the hint (actual: null)`；`✓ F7/A1: hidden period freezes the displayed log rows (actual: 9)`；`✓ F7/A1/A4: Chinese hint text matches streamNew exactly for k=1 (actual: "↓ 1 条新日志")`；`✓ F7/A1: k=16 yields N=16, not capped at 15 (actual: "↓ 16 条新日志")`；`✓ F7/A1: duplicate event seq is counted once (actual: "↓ 1 条新日志")`；`✓ N2: visible rows capped at 15 with 309 collab rows`；`✓ N2: hidden repeated renders do not inflate N (actual: "↓ 1 条新日志")`；`✓ F7/A1: session switch resets unread and hint (empty session)`。对抗探针：`E1 same-frame= ↓ 1 条新日志`；`P4 k=100+dup= ↓ 100 条新日志 rows= 15`。实现依据：`settleUnread()` 基于未截断 `collabRowsOf()` 按 `row.seq` 去重累计；`trimSeqSet(set, keepSeqs, cap=240)` 只淘汰已不在实时事件窗口的 seq（N2），`sessionIdRef` 保证切换瞬间读取当前会话（N1）。 |
| **A2** 可见期注入不累计未读、无提示行 | **通过** | `CMD_TEST`：`✓ F7/A2: initial visible render has no stream-new hint (actual: null)`；`✓ F7/A2: visible-period new log produces no hint (actual: null)`；`✓ F7/A2: visible new row appended (newest first)`；`✓ F7/A9: visible append preserves the 15-row cap (actual: 15)`。实现依据：`settleUnread()` 在 `logVisible===true` 时仅登记 `accountedSeqs` 不递增 `unread`。 |
| **A3** 恢复可见且 N≥1 显示提示行；0 新增不显示 | **通过** | `CMD_TEST`：`✓ F7/A1/A4: ... k=1 ("↓ 1 条新日志")`；`✓ F7/A3: hint shows N=3 on recovery (actual: "↓ 3 条新日志")`；`✓ F7/A3/A7: visibility toggle 1/2/3 with 0 new events shows no hint (actual: null)`；`✓ F7/A7: recovery does not auto-scroll (actual: 0)`；`✓ N2: recovery with zero additions mounts no hint (actual: null)`。对抗探针：`P3 en= ↓ 2 new log rows`（隐藏期切语言后恢复可见按当前语言呈现）。 |
| **A4** 中文文案逐字符匹配 `streamNew` | **通过** | `CMD_TEST`：`✓ F7/A4/A11: zh streamNew dictionary key exact (actual: "↓ {n} 条新日志")`；`✓ F7/A1/A4: ... ("↓ 1 条新日志")`；`✓ F7/A4: zh hint reads ↓ 2 条新日志`；`✓ F7/a11y: button aria-label and title equal streamNew`。源码：`client.js:221` 既有 `streamNew: '↓ {n} 条新日志'`；提示行直接 `t("streamNew", { n: viewState.unread })`，无拆串/前后缀。 |
| **A5** 英文文案精确 + 语言切换同步 | **通过** | `CMD_TEST`：`✓ F7/A5/A11: en streamNew dictionary key exact (actual: "↓ {n} new log rows")`；`✓ F7/A5: switching to en updates hint text immediately (actual: "↓ 2 new log rows")`；`✓ F7/A5: en aria-label/title also update`；`✓ F7/A5: switching back to zh restores Chinese hint (actual: "↓ 2 条新日志")`。对抗探针：`P3 k+m en= ↓ 5 new log rows` → `P3 zh= ↓ 5 条新日志`。 |
| **A6** 点击提示行滚到最新日志末尾、N 清零、提示消失 | **通过** | `CMD_TEST`：`✓ F7/A6: hint button is clickable`；`✓ F7/A6: hint unmounts after click (actual: null)`；`✓ F7/A6: scrollIntoView({block:"nearest"}) called on click (instant, newest-first target)`；`✓ F7/A6: exactly one scrollIntoView call per click`；`✓ F7/A6: rows unchanged by the click (actual: 15)`；`✓ B3/E5: scrollIntoView runs post-commit on fresh top row (actual: 1)`；`✓ B3/E5: scroll uses block:nearest (instant, newest-first)`；`✓ B3/E5: stale frozen row is never scrolled (actual: 0)`；`✓ B2: scrollIntoView hits the replacement DOM node (actual: 1)`。对抗探针：`P2 scroll= [["row",{"block":"nearest"}]]`（`buildLog()` newest-first，首行即最新）。实现依据：`clearStreamNew()` 置 `pendingScrollToNewest`，commit 后 effect 通过 `logNodeRef.current` 定位最新 DOM 行。 |
| **A7** N=0 滚动/反复切换可见性无提示；清除后不再出现 | **通过** | `CMD_TEST`：`✓ F7/A3/A7: visibility toggle 1/2/3 with 0 new events shows no hint (actual: null)`；`✓ F7/A7: repeated visibility toggles never auto-scroll (actual: 2, expected: 2)`；`✓ F7/A7: hint retained when log becomes hidden again ("↓ 3 条新日志")`；`✓ F7/A7: hint retained after second recovery (no auto-dismiss)`；`✓ F7/A7: hint gone after click (actual: null)`；`✓ F7/A7: no hint reappears after clear + visibility toggles (actual: null)`；`✓ N3: hidden state survives replay; 2 post-replay events counted (actual: "↓ 2 条新日志")`。 |
| **A8** append-only、已有行不重绘/hover 与选中态保持、`message-enter` 0.2s、`motion-off` 直接出现 | **通过**（工具层；DOM 身份/hover 真实目检见 §5 覆盖缺口） | `CMD_TEST`：`✓ F7/A8: supplemented rows are marked seen (no entrance animation) (actual: 0)`；`✓ F7/A8: 15 supplemented rows carry no entrance animation (actual: 0)`；`✓ F7/A8: visible new row plays rise 0.2s entrance (dsh-cb-enter-fast) (actual: 1)`；`✓ F4: message-enter (rise 0.2s) on new tasks + log rows`；`✓ F7/A10: hint persists under motion-off (no entrance/exit animation)`；`✓ F1: motion-off none-fallback rule (双写兜底)`；`✓ F9: prefers-reduced-motion equivalent rule`。实现依据：`LogColumn` 以 `key: row.seq` 复用既有行；`seenLogSeqs` 标记补齐/已见行；`dsh-cb-enter-fast` 复用既有 `@keyframes rise` 0.2s；`motion-off` 总开关 `animation:none!important;transition:none!important` 覆盖 `.dsh-cb-root` 全部后代（含提示行）。 |
| **A9** 超过 15 行仅最新 15 行、移除最旧无退出动效；提示行不占配额 | **通过** | `CMD_TEST`：`✓ F7/A9: displayed log rows capped at 15 (actual: 15)`；`✓ F7/A9: logCount stays at 15 while hint shows N=16`；`✓ F7/A9: newest 15 kept, oldest new row dropped`；`✓ F7/A9: logCount excludes the hint (10 rows)`；`✓ F7: hint is a direct child of .dsh-cb-root (outside .dsh-cb-dim-filter)`；`✓ F7: hint is not nested in the dim filter wrapper`；`✓ N2: visible rows capped at 15 with 309 collab rows`。对抗探针：`P4 k=100+dup= ↓ 100 条新日志 rows= 15`。实现依据：`shownLog = allRows.slice(0, LOG_LIMIT)`（`LOG_LIMIT=15`），提示行挂在 `.dsh-cb-log` 外。 |
| **A10** 基线 ≥283/286 全通过；8 keyframes 无第 9 个；双主题/默认浅色不回退 | **通过** | `CMD_TEST`：`ALL 477 CHECKS PASSED`（含 V4.3/V5/V6/V7 全量回归及 V10 树级过滤 10 项）；`✓ A1: exactly 8 keyframes defined (actual: 8, expected: 8)`；`✓ F7/A10: still exactly 8 keyframes (0 new) (actual: 8)`；`✓ F7/A10: design §3.2 style rule present`（6 条样式规则逐条命中）；`✓ F7/A10: motion-off master switch covers the hint`；`✓ F7/A10: V10 dual-theme light blue tokens intact`（`--cb-accent-text:#1d4ed8`、`--cb-card-line:#cddcf7`）；`✓ F1: motion-off none-fallback rule (双写兜底)`；`✓ F9: prefers-reduced-motion equivalent rule`。 |
| **A11** 无外部依赖、无新增投影/RPC/落盘；复用既有 `streamNew` 词条 | **通过** | `CMD_TEST`：`✓ F7/A4/A11: zh streamNew dictionary key exact`；`✓ F7/A5/A11: en streamNew dictionary key exact`；`✓ F7/A11: no external require introduced`；`✓ F7/A11: no new plugin-level side-effect channel registered (actual: 1, expected: 1)`；`✓ F7/A11: no new persisted key: cb6-motion` / `dsh-cb-dim`（遍历 `localStorageStore` 无新增键）；`✓ disposer runs cleanly`（6 次）与 `✓ locale dictionaries disposed`。源码核对：`client.js` 仅 `require("react")`（第 41 行），F7 状态全部在内存 `viewState`（`logVisible/unread/accountedSeqs/frozenRows/streamNewShown/pendingScrollToNewest`），无新投影/RPC/落盘。 |

## 2. 对抗性边界验证补充（最终冻结版本，独立探针）

| 场景 | 命令/探针输出 | 结论 |
|---|---|---|
| 重复 seq（同一隐藏期重复注入 seq=250） | `P4 k=100+dup= ↓ 100 条新日志 rows= 15` | 通过，按 seq 去重 |
| hidden → 0 新增 → visible 反复 3 次 | `F7/A3/A7: visibility toggle 1/2/3 ... (actual: null)` | 通过，无提示、无自动滚动 |
| 同帧可见性切换（E1：中间无 hidden render） | `E1 same-frame= ↓ 1 条新日志`；`✓ N1: same-frame E1 after session switch reads current session (N=1)` | 通过 |
| 提示态下再次不可见并新增（N=k+m） | `B3/E5: hint retained while hidden and N grows to k+m=3 (actual: "↓ 3 条新日志")`；探针 `P3 k+m en= ↓ 5 new log rows` | 通过，保留并累加 |
| 隐藏期点击提示行（B3/E5） | `B3: click hint while log is hidden`；`B3/E5: scrollIntoView runs post-commit on fresh top row (actual: 1)`；`stale frozen row is never scrolled (actual: 0)` | 通过 |
| 回放/对比态边界（B4/N3） | `B4: event injected during replay is not counted as unread (actual: null)`；`✓ N3: hidden state survives replay; 2 post-replay events counted (actual: "↓ 2 条新日志")`；`✓ N3: exiting replay while hidden keeps frozen snapshot rows`；探针 `P6 compare= null` → `P6 close= null` | 通过，只读态不累计、隐藏态跨回放保持 |
| 空会话与会话切换（B1/N1） | `✓ B1: empty-session mount creates no observer (actual: 0)`；`✓ N1: empty rootB mount creates no observer (actual: 0)`；`✓ N1: observer attached after switching to rootA (actual: 1)`；`✓ B1: logVisible works after delayed .dsh-cb-log mount (actual: "↓ 1 条新日志")` | 通过 |
| DOM 节点替换后观察者重绑（B2） | `✓ B2: replacing .dsh-cb-log rebuilds the observer (actual: 2)`；`old observer disconnected on node replacement`；`scrollIntoView hits the replacement DOM node (actual: 1)`；`stale DOM node is never scrolled (actual: 0)` | 通过 |
| >240 行事件窗口 seq 修剪（N2） | `✓ N2: hidden >240 rows first/second/third render shows no false hint (actual: null)`；`✓ N2: recovery with zero additions mounts no hint (actual: null)`；`✓ N2: hidden repeated renders do not inflate N (actual: "↓ 1 条新日志")` | 通过，不误报未读 |
| 语言切换（隐藏期/提示态/切回） | 探针 `P3 en= ↓ 2 new log rows` → `P3 k+m en= ↓ 5 new log rows` → `P3 zh= ↓ 5 条新日志` → `P3 cleared= null` | 通过 |
| motion-off | `F7/A10: hint persists under motion-off`；CSS 总开关 `animation:none!important;transition:none!important` 覆盖提示行（stub 不计算 CSS，见 §4） | 通过（CSS 规则已验证） |
| 无 IntersectionObserver 降级 | `F7: no-IO headless degradation stays always-visible (no hint) (actual: null)`；探针 `P8 no-IO= null` | 通过 |

## 3. 缺陷清单

**最终冻结版本无阻塞级缺陷**：A1–A11 均通过，477/477 门禁全绿，无未解释失败。

评审阶段发现并已由 developer 修复、本轮复验通过的 8 项历史缺陷（记录备查）：

1. **E1 同帧可见性切换丢失未读**（隐藏→注入→恢复可见无中间渲染）：现通过 `settleUnread(collabRowsOf(latestEventEntries(), tRef.current))` 在切换瞬间结算，复验 `↓ 1 条新日志`。
2. **B1 空会话挂载时不创建/不观察 IO**：改为 callback ref `logRef`，`.dsh-cb-log` 实际挂载时才建观察者，复验 `B1: empty-session mount creates no observer (actual: 0)`。
3. **B2 `.dsh-cb-log` 节点替换后观察者持有旧 target**：callback ref 先 `disconnectLogObserver()` 再建新观察者，滚动目标取实时 DOM，复验 `B2` 7 项全通过。
4. **B3/E5 隐藏期点击提示行滚动旧冻结行**：改为 `pendingScrollToNewest` 在 commit 后 effect 中滚动最新 DOM 行，复验 `B3/E5` 全通过。
5. **B4 回放窗口事件泄露为未读**：进入 `!streamLive` 时结算 `accountedSeqs` 并清提示态，复验 `B4` 全通过。
6. **N1 切换会话后 IO 回调仍读首渲染旧 `sessionId`**：新增 `sessionIdRef` 并在 `latestEventEntries()` 中读取当前会话，复验 `N1: same-frame E1 after session switch reads current session (N=1)`。
7. **N2 事件窗口 >240 行时 `accountedSeqs` 淘汰当前窗口 seq 导致重复渲染反复虚增 N**：`trimSeqSet(set, keepSeqs, cap=240)` 保留 `seqsOf(list)` 当前窗口 seq，复验 `N2` 6 项全通过。
8. **N3 隐藏态进入回放后被强制改写为可见、退出回放日志区空白**：`!streamLive` 不再重写 `logVisible`，`frozenRows` 保留最新 15 行快照，复验 `N3` 6 项全通过。

**设计口径偏差（非 A1–A11 功能失败，提请 lead/reviewer 知悉）**：设计方案 §3.1/§3.2 采用琥珀色 token（`--cb-accent:#f5c518`/`#b8860b`、`--cb-accent-text:#8f6400`），而最终冻结版本含用户并发引入并收敛的 V10 蓝色主题（`--cb-accent-text:#1d4ed8`、`--cb-card-line:#cddcf7`），对应测试断言为 `F7/A10: V10 dual-theme light blue tokens intact`。双主题与默认浅色基线未回退、8 keyframes 不变，A10 判「通过」，但视觉 token 与设计文档的琥珀描述不一致，需产品/设计侧确认是否接受 V10 覆盖。

## 4. 测试基建问题（单独列出，未修改）

1. **外部并发会话多轮改写被测文件导致测试结果漂移**：17:30 首跑冻结前版本（SHA256 `45497226...`）386/386 PASS；17:31 外部蓝色主题重绘替换 client.js，短暂 `5 of 386 CHECKS FAILED`（旧浅色 token 断言失败），17:32 出现 `SyntaxError: Unexpected string`（`content:''` 单引号未转义）致 node 崩溃；17:36 中间版本 389 项 4 失败；17:40→17:41 合并 V10 蓝色主题后 439/439 → 442/442（SHA1 `09e04a11...`、render-test.mjs `742e5ec7...`）；经 reviewer 第 2 轮 N1–N3 返工与外部 V10 P1 树级过滤收敛，最终冻结版本 SHA1 `d11e50fb...`（render-test.mjs `b56f6d45...`）477/477 全绿。期间 `render-test.mjs` 也被外部会话调整断言（lead 通知中曾出现 `33c0a4a4...` 与实测 `742e5ec7...` 的短暂不一致），lead 已确认属外部并发调整。本轮全部结论以最终冻结版本为准。
2. **mini React / DOM stub 的仿真局限**（`render-test.mjs` 第 35–200、338–505 行）：函数组件立即执行生成纯对象树，HTML 字符串序列化断言无法验证真实 DOM 节点同一性、CSS 计算样式、真实布局与滚动位置；`IntersectionObserver` 由 `makeIOController()` 手动 `trigger()` 而非真实相交算法；`renderPreFlush` / `effectCleanups` 为 harness 自定义时序，与真实 React commit/effect 时序仅近似。因此「hover/选中态保持」「最新行进入可视区末端」「motion-off 真正不播动画」在工具层只能通过类名/规则/调用参数间接验证。
3. **提示文案提取器脆弱性**：`hintTextOf()` 用 `indexOf('className="dsh-cb-stream-new-btn"')` 后正则匹配最后一个 `>([^<>]*)</button>`，若按钮内新增子元素或出现第二个同类按钮会误提取；当前实现下有效。
4. **测试计数口径**：开发交付说明称「新增 90 项断言」，实际最终净增 191 项（286→477）；且 `runPlugin()` 每次调用固定附带 3 项通用 loader 断言，跨场景重复计数。建议后续报告统一按净增与专段分别统计。

## 5. 覆盖缺口与手动验证建议

工具层之外，以下验收语义需在真实 DSH 宿主 + 浏览器人工复核（本次只读源码与终端命令，未改宿主界面）：

1. **A6 滚动位置目检**：在真实看板中让 `.dsh-cb-log` 不可见并注入 ≥16 条日志，恢复可见后点击「↓ 16 条新日志」，确认视口定位到**最新日志行**（`buildLog()` newest-first，首行即最新），滚动瞬时（`behavior:auto`），未误滚到 DOM 末尾。
2. **A8 DOM 身份与 hover/选中态**：可见期追加新行、隐藏期冻结与恢复补齐后，用 DevTools 核对已有 `.dsh-cb-log-row` DOM 节点未被重建（key=`seq`），并确认鼠标 hover 和文本选中态不丢失。
3. **A8/A10 动效归零**：分别开启顶栏 `motion-off` 与系统「减少动态效果」，目检可见期新行无 `rise` 上浮、提示行出现/消失无动效、hover 0ms 切换；核对 `animation:none!important` 生效。
4. **A9 视觉配额与定位层**：核对提示行在视口底部居中、单行、不占 15 行配额、不遮挡日志内容；dim 模式下提示行位于 `.dsh-cb-dim-filter` 外不被 `filter` 拖走；窄屏（≤640px）单行不换行。
5. **A4/A5 真实语言切换**：通过宿主中文/英文界面切换，核对提示行文本、`aria-label`、`title` 逐字符一致。
6. **A7 真实 IntersectionObserver**：实际滚动 `.dsh-cb-root` 使日志窗完全移出/进入可视区，核对 root/threshold=0 语义、抽屉/弹窗遮罩不误判为不可见、反复切换不出现假提示。
7. **N1/N2/N3 长时运行复核**：真实会话切换后同一帧可见性切换、>240 条事件窗口长时隐藏/反复渲染、隐藏态进入并退出回放后继续累计，确认无虚增/丢失/空白。
8. **设计 §2.3 无障碍**：Tab 可达提示行按钮，Enter/Space 等价点击，`:focus-visible` 2px 焦点环，`role="status" aria-live="polite"` 朗读一次 N 且不抢焦点。
9. **V10 主题视觉确认**：确认最终蓝色主题与 A10「双主题与默认浅色不回退」及设计文档琥珀口径的取舍已获 lead/设计确认。

## 6. 交付与范围声明

本次仅更新本报告文件 `agent-team/docs/test-reports/kanban-b001-stream-new.md`；未修改任何业务代码、测试用例或部署副本，未降低验证标准；对抗性边界探针全部内存执行，未产生额外文件。
