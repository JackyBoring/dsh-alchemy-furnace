/**
 * 多 Agent 协作看板 V6.0 动效与品牌 — Client half (V5 full pack preserved).
 *
 * V4.3 base (kept): session-bound conversation.view tab; layout A stage
 * swimlanes with cards living in their stage columns; single amber focus on
 * the current lane; dashed 需求 placeholder; trailing dashed 机动 lane;
 * three-segment instrument cards; five-line border budget incl. the light
 * neutral hairline (--cb-card-line); host-derived tokens, pure-white light
 * anchor; @supports-gated color-mix; narrowed poll deps; symmetric disposal.
 *
 * V5 additions (one-shot batch, PRD kanban-v5-enhancements.md):
 *  - P1 done-lane auto-collapse to a 44px rail (dot + vertical ✓ role + stage
 *    time), hover expands without memory, click expands via view-state (P5),
 *    keyboard focusable with Enter/Space;
 *  - P2 card drawer (400px/360px/full-width, × / mask / Esc, instant swap,
 *    no scroll lock) with turn/history action lists, context + large trend,
 *    elapsed rows, deliverable placeholders, and the S1 action row;
 *  - P3 sparkline: inline SVG polyline over a 12-sample / 36s ring buffer
 *    (memory only), same tone source as the meter, dashed "no samples" form;
 *  - P4 dim widget mode (◐): per-theme dim token groups + saturate/brightness
 *    fallback filter, persisted to localStorage;
 *  - P5 view-state memory across the 3s poll (drawerAgentId, expandedCards,
 *    highlight, ask, action messages; dim in localStorage);
 *  - P6 per-stage elapsed time derived from the session event window;
 *  - P7 task chip via [assign:<internal-name>] note markers + locate/highlight;
 *  - P8 top metric strip (tokens in/out summed over child usage; cost = —);
 *  - P9 failure aggregation chips that open the drawer and locate the card;
 *  - P10 card slimming (hero → sparkline → meter, task row, history/deliverables
 *    sink into the drawer);
 *  - S1 inline ops for failed/stalled continuable agents (重试/终止/询问) via
 *    ctx.remote.subagents.prompt / interruptByUser; disabled with the reason
 *    when the channel or the scope forbids it (one-shot/external/no channel);
 *  - S2 replay bar reading <workspace>/.kanban/snapshots/<session-id>/ via
 *    ctx.remote.workspaceFiles list/read (+changes for the ready badge);
 *    frame-driven lane/dot/card rendering, live restore on exit; the bar
 *    renders a 暂无快照 placeholder when the channel or files are unavailable.
 */
window.__ModuleLoader__.load({
  id: 'dsh-alchemy-furnace',
  factory(require) {
    const React = require('react')
    const { useState, useEffect, useMemo, useCallback, useRef, useSyncExternalStore, Fragment } = React
    const h = React.createElement

    const PKG = 'dsh-alchemy-furnace'
    const VIEW_ID = PKG + ':kanban'
    const NS = 'kanbanV3'
    const POLL_MS = 3000
    /** An open subagent turn whose projection watermark lags this far behind is "stalled". */
    const STALL_MS = 120000
    const LOG_LIMIT = 15
    /** Progress-bar tones: yellow above 80%, red above 90%. */
    const CONTEXT_WARN_PCT = 80
    const CONTEXT_DANGER_PCT = 90
    /** P6: a single stage running longer than this turns its elapsed figure yellow. */
    const STAGE_TIME_WARN_MS = 30 * 60 * 1000
    /** P3: ring buffer of context percentages (one per poll, ~36s window). */
    const SPARK_POINTS = 12
    /** P2: drawer list sizes. */
    const DRAWER_ROWS = 20
    /** P7/P9: static highlight duration (ms) before the border is removed. */
    const HIGHLIGHT_MS = 2000
    /** S2: snapshot directory under the session workspace root. */
    const REPLAY_SNAP_DIR = '/.kanban/snapshots/'
    /** P4: dim-mode persistence key. */
    const DIM_KEY = 'dsh-cb-dim'
    /** F1: motion master-switch persistence key (V5 P5 memory table row). */
    const MOTION_KEY = 'cb6-motion'
    /** F8: static dark-brand favicon (data-URI SVG, geometry = the header logo). */
    const FAVICON_DATA_URI = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" fill="none" stroke="%23f5c518"/><rect x="6" y="13" width="3.5" height="6" fill="%23f5c518"/><rect x="10.25" y="9" width="3.5" height="10" fill="%23f5c518"/><rect x="14.5" y="5" width="3.5" height="14" fill="%23f5c518"/></svg>'
    /** Stable empty identities: fresh literals per render would re-trigger the poll effect. */
    const EMPTY_VALUES = Object.freeze({})
    const EMPTY_CATALOG = Object.freeze([])

    /** Pipeline stages, in order. */
    const STAGES = ['需求', 'PRD', '设计', '开发', '测试', '评审', '交付']
    /** Pipeline stage each collaboration role advances; roles without an entry do not move the pipeline. */
    const ROLE_STAGE = {
      'product-manager': 1,
      'ui-designer': 2,
      'developer': 3,
      'tester': 4,
      'reviewer': 5,
      'lead': 6,
    }
    const STAGE_ROLE = ['', 'product-manager', 'ui-designer', 'developer', 'tester', 'reviewer', 'lead']
    const HEALTH_RANK = { normal: 1, stalled: 2, failed: 3 }
    const ROLE_ZH = {
      'product-manager': '产品经理',
      'ui-designer': 'UI 设计师',
      'developer': '开发工程师',
      'tester': '测试工程师',
      'reviewer': '评审员',
      'lead': '主管',
    }

    function roleDisplay(name) {
      return ROLE_ZH[String(name ?? '').toLowerCase()] ?? String(name ?? '')
    }

    function entryRole(entry) {
      return String(entry?.name ?? entry?.label ?? '').toLowerCase()
    }

    const COLLAB_TOOLS = new Set([
      'subagent', 'subagent_fork', 'send_message', 'session_send_message', 'spawn_teammate',
      'interrupt_agent', 'wait_agent', 'list_agents', 'list_subagent_models',
      'team_task_create', 'team_task_get', 'team_task_list', 'team_task_update',
      'timeline_tasks',
    ])

    const DICT_ZH = {
      title: '炼丹炉',
      refreshedAt: '// 更新于 {time}',
      noSession: '本会话暂无协作数据',
      noSessionSub: '往炉里投入一条需求，便会自动开炉、派活、验收。',
      noSessionHint: 'waiting for session projections…',
      sectionPipeline: '流水线 × Agent',
      furnaceNow: '正在炼',
      furnaceStuck: '卡在',
      furnaceNext: '下一步',
      furnaceIdle: '炉子空着 · 提一条实现需求，或点「▸ 发起流水线」开炉',
      furnaceEnded: '上一轮已结束，等待新需求',
      sectionTasks: '任务树',
      sectionLog: '协作日志',
      logSearch: '筛选日志',
      logSearchPlaceholder: '筛选关键词…',
      logEmptyQuery: '没有匹配的日志',
      colTodo: '待办',
      colActive: '进行中',
      colDone: '已完成',
      treeProgress: '需求进度',
      bottleneckTip: '瓶颈阶段：{stage}（按真实事件耗时计算）',
      healthNormal: '正常',
      healthStalled: '停滞',
      healthFailed: '未正常结束',
      healthFailedTip: '上一轮未正常结束：子 Agent 会话被中断或异常退出，不是任务本身的业务失败。',
      healthStalledTip: '停滞：子 Agent 仍在运行，但超过 2 分钟没有新的投影推进。',
      healthUnknown: '未知',
      standby: '未上场',
      actionRunning: '执行中 {m}',
      actionIdle: '空闲 {m}',
      actionFailed: '等待处理',
      labelAction: '动作',
      labelElapsed: '耗时',
      labelContextBar: '上下文容量',
      contextTip: '10 格代表模型上下文窗口容量（每格 10%）：超过 80% 变黄、90% 变红；不代表任务完成进度。',
      advanceTo: '推进: {stage}',
      laneFlex: '机动',
      laneFlexWho: '非编制内',
      laneUser: '由用户提出 · 无驻守 Agent',
      laneUserWho: '用户',
      modeContinuable: '持续',
      modeOneShot: '一次性',
      modeExternal: '外部',
      modeUnknown: '子代理',
      treePaused: '暂停',
      treeBlocked: '受阻',
      treeRetired: '已退役',
      emptyTasks: '当前会话没有 Timeline 任务树数据（未启用或尚无任务）。',
      emptyTasksCompact: '任务树 · 暂无需求，提一条需求后自动生成',
      emptyLogCompact: '协作日志 · 等待第一条协作动作',
      emptyLog: '暂无协作动作记录。',
      logCount: '最新 {n} 条',
      logSpawn: '启动子 Agent',
      logTeamQueued: '团队消息排队',
      logTeamDelivered: '团队消息送达',
      logTeamTask: '团队任务更新',
      dimToggle: '低亮度挂件模式',
      motionToggle: '动效总开关',
      sparkHint: '近 36s',
      sparkNone: '暂无采样',
      sparkTitle: '上下文占用近 36 秒趋势',
      taskRow: '任务',
      drawerTurns: '本轮动作',
      drawerHistory: '历史动作',
      drawerContext: '上下文',
      drawerElapsed: '耗时',
      drawerDeliver: '交付物',
      drawerPending: '— 待接入',
      drawerNote: '仅内存事件窗口，不含宿主持久日志',
      drawerEmpty: '—',
      drawerTurnNow: '当前轮',
      drawerTurnTotal: '累计运行',
      metricsIn: '累计 TOKENS IN',
      metricsOut: '累计 TOKENS OUT',
      metricCost: '预估成本',
      replayTitle: '回放',
      replayNone: '暂无快照',
      replayLive: '退出回放',
      replayBadge: '可回放',
      laneExpand: '展开已完成阶段',
      laneFold: '折叠',
      // V7 dictionary
      launcherBtn: '▸ 发起流水线',
      launcherTitle: '发起流水线',
      launcherSub: '需求将填入会话输入框，回车确认后由 lead 自动拆分建树并派产品经理。',
      launcherPlaceholder: '一句话描述你想要的功能或改动…',
      launcherFill: '填入会话输入框',
      launcherDone: '已填入 ✓',
      launcherCopy: '复制原文',
      launcherFail: '当前输入框不支持自动填入，请手动粘贴后回车确认。',
      launcherMode: '半自动模式 · insertQuote 通道',
      cancel: '取消',
      durationTitle: '⏱ 阶段耗时',
      durationBottleneck: '瓶颈',
      durationRunning: '进行中',
      durationTotal: '流水线总耗时 {m} · 瓶颈 = {stage} {d}',
      profileTitle: '画像',
      profileTasks: '累计任务',
      profileAvg: '平均耗时',
      profileRework: '返工率',
      profileFirstPass: '一次通过率',
      profileGrowing: '数据积累中 ({n}/3)',
      compareBtn: '对比',
      compareTitle: '快照对比',
      compareA: '快照 A',
      compareB: '快照 B',
      compareGrowing: '快照积累中 ({n}/2)',
      compareStage: '阶段',
      compareRework: '返工轮次',
      compareStatus: 'Agent 状态变化',
      taskCols: '三列',
      taskGraph: '依赖图',
      taskFocus: '仅进行中',
      taskShowAll: '显示全部',
      taskDoneOnly: '仅已完成',
      taskHidden: '已隐藏 {n} 项',
      focusEmptyHidden: '当前没有进行中任务 · 点击「显示全部」查看已隐藏的 {n} 项',
      agentDetail: 'Agent 详情',
      openDetail: '打开 Agent 详情',
      depCycle: '存在环依赖：{n}',
      depDangling: '悬空',
      streamNew: '↓ {n} 条新日志',
    }
    const DICT_EN = {
      title: 'Alchemy Furnace',
      refreshedAt: '// updated {time}',
      noSession: 'No collaboration data in this session',
      noSessionSub: 'Feed the furnace a request; it will light up, delegate, and refine.',
      noSessionHint: 'waiting for session projections…',
      sectionPipeline: 'Pipeline × Agents',
      furnaceNow: 'Forging',
      furnaceStuck: 'Blocked',
      furnaceNext: 'Next',
      furnaceIdle: 'Furnace idle · describe a task or use "▸ Start pipeline"',
      furnaceEnded: 'Previous run ended, awaiting a new request',
      sectionTasks: 'Task tree',
      sectionLog: 'Activity log',
      logSearch: 'Filter log',
      logSearchPlaceholder: 'Filter keyword…',
      logEmptyQuery: 'No matching log rows',
      colTodo: 'To do',
      colActive: 'In progress',
      colDone: 'Done',
      treeProgress: 'Requirement progress',
      bottleneckTip: 'Bottleneck stage: {stage} (derived from real event timings)',
      healthNormal: 'Healthy',
      healthStalled: 'Stalled',
      healthFailed: 'did not finish',
      healthFailedTip: 'Last turn did not finish cleanly: the subagent session was interrupted or exited abnormally; this is not a business-logic failure.',
      healthStalledTip: 'Stalled: the subagent is still open but its projection has not advanced for over 2 minutes.',
      healthUnknown: 'Unknown',
      standby: 'Standby',
      actionRunning: 'Running {m}',
      actionIdle: 'Idle {m}',
      actionFailed: 'needs attention',
      labelAction: 'Action',
      labelElapsed: 'Elapsed',
      labelContextBar: 'Context capacity',
      contextTip: '10 slots = model context window capacity (10% each): warns at 80%, danger at 90%. Not task completion progress.',
      laneFlex: 'Flex',
      laneFlexWho: 'Non-roster',
      laneUser: 'Raised by the user · no resident agent',
      laneUserWho: 'User',
      modeContinuable: 'Continuable',
      modeOneShot: 'One-shot',
      modeExternal: 'External',
      modeUnknown: 'Subagent',
      treePaused: 'Paused',
      treeBlocked: 'Blocked',
      treeRetired: 'Retired',
      emptyTasks: 'No Timeline task-tree data for this session (not enabled, or no tasks yet).',
      emptyTasksCompact: 'Task tree · no requirements yet',
      emptyLogCompact: 'Activity log · waiting for the first collaboration action',
      emptyLog: 'No collaboration activity yet.',
      logCount: 'last {n}',
      logSpawn: 'Spawned subagent',
      logTeamQueued: 'Team message queued',
      logTeamDelivered: 'Team message delivered',
      logTeamTask: 'Team task updated',
      dimToggle: 'Dim widget mode',
      motionToggle: 'Motion master switch',
      sparkHint: 'last 36s',
      sparkNone: 'no samples yet',
      sparkTitle: 'Context usage trend, last 36 seconds',
      taskRow: 'Task',
      drawerTurns: 'Current turn',
      drawerHistory: 'Earlier actions',
      drawerContext: 'Context',
      drawerElapsed: 'Elapsed',
      drawerDeliver: 'Deliverables',
      drawerPending: '— pending integration',
      drawerNote: 'in-memory event window only; host durable log not included',
      drawerEmpty: '—',
      drawerTurnNow: 'Current turn',
      drawerTurnTotal: 'Total run',
      metricsIn: 'TOTAL TOKENS IN',
      metricsOut: 'TOTAL TOKENS OUT',
      metricCost: 'EST. COST',
      replayTitle: 'Replay',
      replayNone: 'No snapshots',
      replayLive: 'Exit replay',
      replayBadge: 'Replay ready',
      laneExpand: 'Expand done stage',
      laneFold: 'Fold',
      // V7 dictionary
      launcherBtn: '▸ Start pipeline',
      launcherTitle: 'Start pipeline',
      launcherSub: 'Your request will be inserted into the composer; press Enter to let lead decompose it.',
      launcherPlaceholder: 'Describe the feature or change in one sentence…',
      launcherFill: 'Insert into composer',
      launcherDone: 'Inserted ✓',
      launcherCopy: 'Copy text',
      launcherFail: 'Composer cannot be filled automatically; paste manually and press Enter.',
      launcherMode: 'semi-auto · insertQuote channel',
      cancel: 'Cancel',
      durationTitle: '⏱ Stage duration',
      durationBottleneck: 'bottleneck',
      durationRunning: 'running',
      durationTotal: 'Total {m} · bottleneck = {stage} {d}',
      profileTitle: 'Profile',
      profileTasks: 'Tasks',
      profileAvg: 'Avg time',
      profileRework: 'Rework',
      profileFirstPass: 'First pass',
      profileGrowing: 'gathering data ({n}/3)',
      compareBtn: 'Compare',
      compareTitle: 'Snapshot compare',
      compareA: 'Snapshot A',
      compareB: 'Snapshot B',
      compareGrowing: 'gathering snapshots ({n}/2)',
      compareStage: 'Stage',
      compareRework: 'Rework',
      compareStatus: 'Agent status changes',
      taskCols: 'Columns',
      taskGraph: 'Dependency',
      taskFocus: 'Active only',
      taskShowAll: 'Show all',
      taskDoneOnly: 'Done only',
      taskHidden: '{n} hidden',
      focusEmptyHidden: 'No active tasks · click Show all to view {n} hidden items',
      agentDetail: 'Agent details',
      openDetail: 'Open agent details',
      depCycle: 'Cyclic dependency: {n}',
      depDangling: 'dangling',
      streamNew: '↓ {n} new log rows',
    }

    // ---- formatting helpers ----

    function pad2(n) { return n < 10 ? '0' + n : String(n) }

    function clockOf(ms) {
      const d = new Date(ms)
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
    }

    function fmtClockSec(ms) {
      const d = new Date(ms)
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
    }

    function fmtDuration(ms) {
      if (!Number.isFinite(ms) || ms < 0) return '—'
      const s = Math.floor(ms / 1000)
      if (s < 60) return s + 's'
      const m = Math.floor(s / 60)
      if (m < 60) return m + 'm'
      const hh = Math.floor(m / 60)
      return hh + 'h ' + (m % 60) + 'm'
    }

    function fmtTokens(n) {
      if (!Number.isFinite(n) || n < 0) return '—'
      if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
      if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
      return String(n)
    }

    function truncate(text, max = 80) {
      const s = String(text)
      return s.length <= max ? s : s.slice(0, max - 1) + '…'
    }

    function shortId(id) {
      return typeof id === 'string' && id.length > 8 ? id.slice(-6) : String(id ?? '')
    }

    /** Human summary for one tool-call argument JSON string. */
    function argSummary(raw) {
      if (typeof raw !== 'string' || raw.length === 0) return ''
      let obj = null
      try { obj = JSON.parse(raw) } catch { return truncate(raw) }
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        const keys = ['agent', 'name', 'task', 'title', 'description', 'message', 'prompt', 'text', 'id', 'tree', 'content']
        for (const key of keys) {
          const v = obj[key]
          if (typeof v === 'string' && v.length > 0) return truncate(v)
          if (Array.isArray(v) && v.length > 0) return truncate(v.map(String).join(", "))
        }
      }
      return truncate(raw)
    }

    /** Most descriptive catalog display name for one child entry. */
    function childName(entry) {
      return roleDisplay(entry.name ?? entry.label ?? shortId(entry.id))
    }

    function modeLabel(t, mode) {
      if (mode === 'continuable') return t('modeContinuable')
      if (mode === 'one-shot') return t('modeOneShot')
      if (mode === 'external') return t('modeExternal')
      return t('modeUnknown')
    }

    /**
     * Three-state health for one child, derived only from durable projection facts.
     * failed: the latest closed turn did not complete normally.
     * stalled: an open turn whose projection watermark stopped advancing.
     */
    function deriveHealth(timing, now) {
      if (!timing || typeof timing !== 'object') return 'unknown'
      if (timing.lastTurnCompleted === false) return 'failed'
      if (timing.active && typeof timing.active.through === 'number' && now - timing.active.through > STALL_MS) return 'stalled'
      return 'normal'
    }

    /** True when the child has entered the stage at all (open or closed a turn). */
    function isOnStage(timing) {
      return !!(timing && (timing.active || typeof timing.lastTurnEndedAt === "number"))
    }

    /**
     * Shared dot/health modifier: lane-head dots, lane captions and card-head
     * dots/health text all render the exact same classes/tokens (F8). The
     * health-text COLOR stays in CSS so the light theme can re-anchor the
     * healthy state to text-2 (§3.2 note) without touching markup.
     */
    function dotKey(health, onStage) {
      return onStage && Object.prototype.hasOwnProperty.call(HEALTH_RANK, health) ? health : 'off'
    }

    /** Fill tone of the context meter: '' normal, 'warn' >80%, 'danger' >90%. */
    function contextMeterTone(pct) {
      if (pct === null || !Number.isFinite(pct)) return ''
      if (pct > CONTEXT_DANGER_PCT) return "danger"
      if (pct > CONTEXT_WARN_PCT) return "warn"
      return ''
    }

    const TASK_COLUMN_OF = { pending: "todo", paused: "todo", blocked: "todo", active: "active", done: "done", retired: "done" }

    function taskColumn(task) {
      return TASK_COLUMN_OF[task?.status] ?? 'todo'
    }
    function taskFilterMode() {
      return viewState.taskShowAll ? 'all' : (viewState.taskDoneOnly ? 'done' : 'active')
    }
    /** V10: filter at the whole-requirement (timeline tree) level, never at node level. */
    function treeModeOf(tree) {
      const tasks = Array.isArray(tree?.tasks) ? tree.tasks : []
      const explicit = String(tree?.status ?? '').toLowerCase()
      if (explicit) {
        if (['done', 'completed', 'retired', 'finished'].includes(explicit)) return 'done'
        if (['active', 'running', 'in_progress', 'in-progress', 'pending', 'blocked'].includes(explicit)) return 'active'
      }
      if (tasks.length === 0) return 'done'
      return tasks.every(task => task?.status === 'done' || task?.status === 'retired') ? 'done' : 'active'
    }

    function taskDepth(task, byId, seen) {
      seen = seen ?? new Set()
      if (!task || typeof task.parent !== 'string' || seen.has(task.id)) return 0
      seen.add(task.id)
      const parent = byId.get(task.parent)
      if (!parent) return 0
      return 1 + taskDepth(parent, byId, seen)
    }

    /**
     * Column order: blocked tasks pin to the top of the 待办 column;
     * every other column and the relative order within it stays as recorded.
     */
    function sortColumnTasks(tasks, column) {
      const arr = tasks.slice()
      if (column === 'todo') {
        const blocked = arr.filter(task => task.status === 'blocked')
        const rest = arr.filter(task => task.status !== 'blocked').reverse()
        return blocked.concat(rest)
      }
      // newest first within active / done columns
      return arr.reverse()
    }

    /** Collaboration rows from one event window, newest first (shared by board log and drawer). */
    function collabRowsOf(entries, t) {
      const out = []
      if (!Array.isArray(entries)) return out
      for (let i = entries.length - 1; i >= 0; i--) {
        const entry = entries[i]
        if (!entry || entry.type !== 'event') continue
        const ev = entry.event
        if (!ev || typeof ev !== "object") continue
        const data = ev.data
        if (ev.type === "tool/call" && data && COLLAB_TOOLS.has(data.name)) {
          const actor = typeof data.agent === 'string' && data.agent !== '' ? roleDisplay(data.agent) : null
          out.push({ seq: ev.seq, time: ev.time, role: actor ?? data.name, text: argSummary(data.arguments) })
        } else if (ev.type === "subagent/catalog" && data) {
          out.push({ seq: ev.seq, time: ev.time, role: childName({ name: data.name, label: data.label, id: data.childId }), text: t("logSpawn") })
        } else if (ev.type === "team/message/queued") {
          out.push({ seq: ev.seq, time: ev.time, role: t("logTeamQueued"), text: "" })
        } else if (ev.type === "team/message/delivered") {
          out.push({ seq: ev.seq, time: ev.time, role: t("logTeamDelivered"), text: "" })
        } else if (ev.type === "team/task") {
          out.push({ seq: ev.seq, time: ev.time, role: t("logTeamTask"), text: typeof data?.title === "string" ? truncate(data.title) : "" })
        }
      }
      return out
    }

    /** Board log: newest first, capped. */
    function buildLog(entries, t) {
      return collabRowsOf(entries, t).slice(0, LOG_LIMIT)
    }

    // ---- session target (fallback only; the tab binds to its own session) ----

    /** Collaboration roots: non-blank, non-subagent sessions, newest first. */
    function pickerRows(list) {
      const ids = Array.isArray(list?.ids) ? list.ids : []
      const rows = []
      for (const id of ids) {
        const row = list.byId?.[id]
        if (!row || row.blank === true || row.parentSessionId) continue
        rows.push(row)
      }
      rows.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      return rows
    }

    /**
     * The auto-target: the conversation the main view retains, otherwise the
     * most recently updated collaboration root.
     * Fallback for a missing props.sessionId only; the normal conversation.view
     * slot path always carries the current session and never reaches this.
     */
    function pickAutoSession(list) {
      const rows = pickerRows(list)
      const viewed = rows.find(row => (row.retainedBy?.mainView ?? 0) > 0)
      if (viewed !== undefined) return viewed.sessionId
      return rows[0]?.sessionId ?? ''
    }

    /**
     * Probe the host background token: true when the host theme is dark.
     * The board's amber/state palettes switch on this.
     */
    function detectThemeDark() {
      try {
        const probe = document.createElement("div")
        probe.style.background = "var(--dsw-alias-bg-base)"
        probe.style.display = "none"
        document.body.appendChild(probe)
        const bg = getComputedStyle(probe).backgroundColor
        probe.remove()
        const m = /rgba?\(([^)]+)\)/.exec(bg)
        if (!m) return true
        const parts = m[1].split(",").map(v => parseFloat(v))
        if (parts.length < 3 || parts.some(v => !Number.isFinite(v))) return true
        return (0.299 * parts[0] + 0.587 * parts[1] + 0.114 * parts[2]) / 255 < 0.5
      } catch { return true }
    }

    // ---- hooks ----

    function useSessionEvents(sessions, sessionId) {
      const [source, setSource] = useState(null)
      useEffect(() => {
        // Switching sessions must drop the previous session's event source at
        // once — a retained source keeps feeding stale rows into the log and
        // keeps hasCollab true for a session that has no data.
        setSource(null)
        let cancelled = false
        let timer = null
        const tryBind = () => {
          if (cancelled) return
          const binding = sessionId ? sessions.binding(sessionId) : undefined
          if (binding && binding.eventSource && typeof binding.eventSource.getSnapshot === 'function') {
            setSource(binding.eventSource)
            return
          }
          timer = setTimeout(tryBind, 500)
        }
        tryBind()
        return () => {
          cancelled = true
          if (timer !== null) clearTimeout(timer)
        }
      }, [sessions, sessionId])
      const subscribe = useCallback((cb) => (source ? source.subscribe(cb) : () => {}), [source])
      const getSnapshot = useCallback(() => (source && typeof source.getSnapshot === 'function' ? source.getSnapshot() : null), [source])
      return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
    }

    // ---- V5 view state (P5), channels and derivation ----

    /** P4: dim mode persisted in localStorage (guarded for non-browser runtimes). */
    function readDim() {
      try { return window.localStorage.getItem(DIM_KEY) === "1" } catch { return false }
    }

    /** F1: motion master switch — ON unless explicitly stored off. */
    function readMotion() {
      try { return window.localStorage.getItem(MOTION_KEY) !== "0" } catch { return true }
    }

    function writeMotion(on) {
      try { window.localStorage.setItem(MOTION_KEY, on ? "1" : "0") } catch { /* persistence optional */ }
    }

    /** F8: install the brand favicon once per mount (guarded for headless runs). */
    let faviconInstalled = false
    function installFavicon() {
      if (faviconInstalled) return
      if (typeof document === "undefined" || !document.head || !document.createElement) return
      try {
        if (document.querySelector('link[dsh-favicon]')) return
        const link = document.createElement("link")
        link.setAttribute("rel", "icon")
        link.setAttribute("href", FAVICON_DATA_URI)
        link.setAttribute("dsh-favicon", "")
        document.head.appendChild(link)
        faviconInstalled = true
      } catch { /* headless */ }
    }

    /** P5: UI state that must survive the 3s poll re-render; module-scoped by design. */
    const viewState = {
    drawerAgentId: null,
    expandedCards: new Set(),
    highlightTaskId: null,
    highlightAgentId: null,
    askAgentId: null,
    actionMsg: {},
    pendingOps: {},
    motion: readMotion(),
    dim: readDim(),
    flexCollapsed: true,
    flexOpen: false,
    replay: { status: "none", frames: [], idx: 0, active: false, reason: "" },
    // V7 state
    launcherOpen: false,
    launcherText: '',
    launcherStatus: 'idle', // idle | done | fail
    durationFolded: true,
    taskView: 'cols', // cols | graph
    taskShowAll: false, // default focus on active tasks only
    taskDoneOnly: false, // explicit done-only filter
    compareOpen: false,
    logQuery: '',
    notifiedAgents: new Set(),
    // V7/F7: stream-new hint state (memory only, session-scoped).
    logVisible: true,
    shownRows: null,
    frozenRows: null,
    unread: 0,
    accountedSeqs: new Set(),
    streamNewShown: false,
    pendingScrollToNewest: false,
  }

    /** F7: bound seq sets; never evict a seq still present in the live event window (N2). */
    function trimSeqSet(set, keepSeqs = null, cap = 240) {
      let excess = set.size - cap
      if (excess <= 0) return
      for (const seq of set) {
        if (excess <= 0) break
        if (keepSeqs && keepSeqs.has(seq)) continue
        set.delete(seq)
        excess--
      }
    }
    function seqsOf(rows) {
      const out = new Set()
      for (const row of Array.isArray(rows) ? rows : []) if (row?.seq !== undefined) out.add(row.seq)
      return out
    }

    /** F7: current .dsh-cb-log observer; rebuilt when the DOM node mounts or replaces (B1/B2). */
    let logObserver = null
    function disconnectLogObserver() {
      if (logObserver) { try { logObserver.disconnect() } catch { /* headless */ } }
      logObserver = null
      // B2: reset hidden/unread state on detach so it cannot leak across mounts.
      viewState.logVisible = true
      viewState.shownRows = null
      viewState.frozenRows = null
      viewState.unread = 0
      viewState.accountedSeqs.clear()
      viewState.streamNewShown = false
      viewState.pendingScrollToNewest = false
    }

    function writeDim(v) {
      try { window.localStorage.setItem(DIM_KEY, v ? "1" : "0") } catch { /* persistence optional */ }
    }

    /** Reset per-session view state (P5: drawer/expand/highlight are session-scoped). */
    function resetSessionViewState() {
    viewState.drawerAgentId = null
    viewState.expandedCards.clear()
    viewState.highlightTaskId = null
    viewState.highlightAgentId = null
    viewState.askAgentId = null
    viewState.actionMsg = {}
    viewState.pendingOps = {}
    viewState.flexOpen = false
    viewState.launcherOpen = false
    viewState.launcherText = ''
    viewState.taskShowAll = false
    viewState.taskDoneOnly = false
    viewState.launcherStatus = 'idle'
    viewState.notifiedAgents.clear()
    viewState.logVisible = true
    viewState.shownRows = null
    viewState.frozenRows = null
    viewState.unread = 0
    viewState.accountedSeqs.clear()
    viewState.streamNewShown = false
    viewState.pendingScrollToNewest = false
    seenAgents.clear()
    seenLogSeqs.clear()
    seenTaskIds.clear()
    wallEntered = false
    prevVals.clear()
    flashKeys.clear()
}

    /** S1/S2 command channel: ctx.remote with the mounted subagents/workspaceFiles namespaces. */
    let REMOTE = null
    /** Cordis remote carrier is an on-demand proxy: reading an un-injected
     *  namespace (e.g. 'remote:subagents') throws. Probe safely so the board
     *  degrades to disabled ops instead of crashing the whole view. */
    function remoteNs(name) {
      try { return REMOTE ? REMOTE[name] ?? null : null } catch { return null }
    }
    /** V7/F1: safe composer insertion via the host's inputActions namespace. */
    let INPUT_ACTIONS = null
    function inputActions() {
      try { return INPUT_ACTIONS } catch { return null }
    }
    function insertComposerText(text) {
      const ia = inputActions()
      if (!ia || typeof ia.insertQuote !== 'function') return false
      try { ia.insertQuote(String(text)); return true } catch { return false }
    }
    /** V7/F5: parse [depends:<id>[,<id>...]] from task notes. */
    function dependsOf(task) {
      const raw = [task?.note, task?.description].filter(v => typeof v === 'string').join(' ')
      const m = /\[depends:([^\]]+)\]/i.exec(raw)
      if (!m) return []
      return m[1].split(',').map(s => s.trim()).filter(s => s.length > 0)
    }
    /** V7/F2: derive per-stage durations from the durable event window. */
    function stageDurations(entries, stage) {
      const rows = Array.isArray(entries) ? entries.filter(e => e?.type === 'event') : []
      const times = STAGES.map((_, idx) => {
        const role = Object.keys(ROLE_ZH).find(k => ROLE_STAGE[k] === idx)
        const ev = rows.find(e => e.event?.type === 'subagent/catalog' && role && String(e.event.data?.name ?? '').toLowerCase() === role)
        return ev && Number.isFinite(ev.event?.time) ? ev.event.time : null
      })
      const out = []
      for (let i = 0; i < STAGES.length; i++) {
        const start = times[i]
        const end = i < STAGES.length - 1 ? times[i + 1] : null
        const ms = start !== null ? Math.max(0, (end !== null ? end : Date.now()) - start) : null
        out.push({ idx: i, label: STAGES[i], ms, running: i === stage })
      }
      const known = out.filter(x => x.ms !== null)
      const max = known.length > 0 ? known.reduce((a, b) => (b.ms > a.ms ? b : a)) : null
      return { rows: out, totalMs: known.reduce((s, x) => s + x.ms, 0), bottleneck: max ? max.idx : null }
    }
    /** V7/F3: real-time per-agent stats from the event window (progressive). */
    function agentStats(entryId, entries) {
      const rows = Array.isArray(entries) ? entries.filter(e => e?.type === 'event') : []
      let done = 0, reopened = 0, totalMs = 0
      for (const e of rows) {
        if (e.event?.type !== 'team/task') continue
        const d = e.event.data ?? {}
        const who = String(d.agent ?? d.name ?? '').toLowerCase()
        if (who && who !== entryId) continue
        if (d.status === 'done') done++
        else if (d.status === 'active' && d.previousStatus === 'done') reopened++
        if (Number.isFinite(d.durationMs)) totalMs += d.durationMs
      }
      const rework = done > 0 ? reopened / done : 0
      return { tasks: done, avgMs: done > 0 ? totalMs / done : null, rework, firstPass: done > 0 ? 1 - rework : null }
    }

    /** P3: in-memory ring buffers, one per agent id (never persisted). */
    const sparkBuf = new Map()
    let sparkSession = ""

    // F4/F5: entrance & flash bookkeeping (memory only; cleared per session).
    const seenAgents = new Set()
    const seenLogSeqs = new Set()
    const seenTaskIds = new Set()
    let wallEntered = false
    const prevVals = new Map()
    const flashKeys = new Set()
    let pokeRef = null

    /** F5: mark a value change — returns true while the 600ms flash is live. */
    function flashIfChanged(key, value) {
      const prev = prevVals.get(key)
      prevVals.set(key, value)
      if (prev === undefined || prev === value) return flashKeys.has(key)
      if (!flashKeys.has(key)) {
        flashKeys.add(key)
        setTimeout(() => { flashKeys.delete(key); if (pokeRef) pokeRef() }, 600)
      }
      return true
    }

    function pushSample(entryId, pct) {
      if (pct === null || !Number.isFinite(pct)) return
      let arr = sparkBuf.get(entryId)
      if (!arr) { arr = []; sparkBuf.set(entryId, arr) }
      arr.push(pct)
      if (arr.length > SPARK_POINTS) arr.shift()
    }

    function samplesOf(entryId) {
      return sparkBuf.get(entryId) ?? []
    }

    /** Current context percentage of one child from its projections (null when absent). */
    function contextPctOf(values, onStage) {
      if (!onStage) return null
      const pressure = values?.contextPressure
      const tokens = (pressure && (pressure.projectedTokens ?? pressure.pressureTokens)) ?? null
      const windowTokens = (pressure && pressure.contextWindow) ?? null
      return tokens !== null && windowTokens > 0 ? Math.min(999, Math.round((tokens / windowTokens) * 100)) : null
    }

    /** S1: request id minted before the prompt call (crypto UUID when available). */
    function rid() {
      try { return crypto.randomUUID() } catch { return "req-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8) }
    }

    // ---- pipeline derivation ----

    /** Current pipeline stage: furthest stage whose role is active, else staged-in. */
    function deriveStage(children, list) {
      let activeIdx = -1
      let seenIdx = -1
      for (const entry of children) {
        const stage = ROLE_STAGE[entryRole(entry)]
        if (stage === undefined) continue
        const timing = list.projectionsBySession?.[entry.id]?.values?.subagentTiming
        if (timing && timing.active) activeIdx = Math.max(activeIdx, stage)
        if (timing && (timing.active || typeof timing.lastTurnEndedAt === "number")) seenIdx = Math.max(seenIdx, stage)
      }
      if (activeIdx >= 0) return activeIdx
      if (seenIdx >= 0) return seenIdx
      return 0
    }

    /**
     * Dot state of one lane head: the worst live health among the roster agents
     * mapped to that stage, or "off" (gray hollow) when none is on stage.
     * Stage 0 (需求) has no agent by definition and stays gray.
     */
    function stageDotKey(stageIdx, catalog, list, now) {
      if (stageIdx <= 0) return "off"
      let worst = null
      for (const entry of catalog) {
        if (ROLE_STAGE[entryRole(entry)] !== stageIdx) continue
        const timing = list.projectionsBySession?.[entry.id]?.values?.subagentTiming
        if (!isOnStage(timing)) continue
        const health = deriveHealth(timing, now)
        if (!Object.prototype.hasOwnProperty.call(HEALTH_RANK, health)) continue
        if (worst === null || HEALTH_RANK[health] > HEALTH_RANK[worst]) worst = health
      }
      return worst ?? "off"
    }

    /** Role caption of one lane; 「未上场」 when that roster slot is empty; worst health wins (建6). */
    function stageWho(stageIdx, catalog, list, t, now) {
      const role = STAGE_ROLE[stageIdx]
      if (!role) return null
      let worst = null
      for (const entry of catalog) {
        if (entryRole(entry) !== role) continue
        const timing = list.projectionsBySession?.[entry.id]?.values?.subagentTiming
        if (!isOnStage(timing)) continue
        const health = deriveHealth(timing, now)
        const rank = HEALTH_RANK[health] ?? 0
        if (worst === null || rank > worst.rank) worst = { entry, rank }
      }
      if (worst !== null) return roleDisplay(worst.entry.name ?? worst.entry.label ?? role)
      return t("standby")
    }

    /** Catalog entries living in one stage lane, in catalog order (0..n cards). */
    function laneEntries(stageIdx, catalog) {
      return catalog.filter(entry => ROLE_STAGE[entryRole(entry)] === stageIdx)
    }

    /** Non-roster agents (internal name not in the fixed mapping) → trailing 机动 lane. */
    function flexEntries(catalog) {
      return catalog.filter(entry => ROLE_STAGE[entryRole(entry)] === undefined)
    }

    /**
     * P6: earliest subagent/catalog event time per stage, from the session
     * event window (pure client-side derivation; no projection fields added).
     */
    function stageEnterMap(entries) {
    const enter = {}
    if (!Array.isArray(entries)) return enter
    for (const item of entries) {
    const ev = item?.event
    if (!ev || typeof ev !== "object") continue
    const data = ev.data
    if (ev.type !== 'subagent/catalog' || !data) continue
    const stage = ROLE_STAGE[String(data.name ?? "").toLowerCase()]
    if (stage === undefined || typeof ev.time !== "number") continue
    if (enter[stage] === undefined || ev.time < enter[stage]) enter[stage] = ev.time
}
    return enter
}

    /** P6: elapsed of one stage — done = leave−enter, current = now−enter, else null. */
    function stageElapsedOf(stageIdx, enterMap, stage, now) {
    const enter = enterMap[stageIdx]
    if (typeof enter !== "number") return null
    if (stageIdx < stage) {
    const leave = enterMap[stageIdx + 1]
    return typeof leave === "number" ? Math.max(0, leave - enter) : null
}
    if (stageIdx === stage) return Math.max(0, now - enter)
    return null
}

    /** P7: [assign:<internal-name>] marker extraction (degrades to null). */
    const ASSIGN_RE = /\[assign:([a-z0-9_-]+)\s*\]/i

    function assignedTaskOf(entry, trees, eventEntries) {
      const role = entryRole(entry)
      if (!role || !Array.isArray(trees)) return null
      const candidates = []
      for (const tree of trees) {
        for (const task of Array.isArray(tree.tasks) ? tree.tasks : []) {
          const m = ASSIGN_RE.exec(String(task.note ?? task.meta ?? task.description ?? ""))
          if (m && m[1].toLowerCase() === role) candidates.push(task)
        }
      }
      if (candidates.length === 0) return null
      if (Array.isArray(eventEntries)) {
        for (let i = eventEntries.length - 1; i >= 0; i--) {
          const ev = eventEntries[i]?.event
          if (!ev || ev.type !== "team/task") continue
          const data = ev.data
          const hit = candidates.find(task => task.id === data?.id || task.title === data?.title)
          if (hit) return hit
        }
      }
      return candidates[candidates.length - 1]
    }

    /** P8: first finite numeric usage field of one timing.usage value. */
    function usageNum(usage, keys) {
      if (!usage || typeof usage !== "object") return null
      for (const key of keys) {
        const v = usage[key]
        if (Number.isFinite(v) && v >= 0) return v
      }
      return null
    }

    // ---- view pieces ----

    /**
     * P3: inline SVG trend line over the poll ring buffer. Same tone source as
     * the meter (green ≤80 / yellow >80 / red >90); straight segments only.
     * Fewer than two samples render the dashed baseline + hint (A4).
     */
    /** V2.3: discrete 10-slot capacity meter — deliberately not a progress bar. */
    function CapacitySlots({ t, pct, tone }) {
      const filled = Math.min(10, Math.max(0, Math.round((pct ?? 0) / 10)))
      return h("div", {
        className: "dsh-cb-meter dsh-cb-slots" + (tone ? " dsh-cb-meter-" + tone : ""),
        role: "meter",
        "aria-label": t("labelContextBar"),
        "aria-valuemin": 0,
        "aria-valuemax": 100,
        "aria-valuenow": Math.min(100, pct),
        title: t("contextTip"),
      }, Array.from({ length: 10 }, (_, i) => h("i", { key: i, className: i < filled ? "on" : "" })))
    }
    function Sparkline({ t, samples, tone, width, height }) {
    const w = width ?? 60
    const hgt = height ?? 20
    const pts = Array.isArray(samples) ? samples : []
    if (pts.length < 2) {
    return h("span", { className: "dsh-cb-spark dsh-cb-spark-none", style: { width: w + "px", height: hgt + "px" } },
    h("svg", { width: w, height: hgt, viewBox: "0 0 " + w + " " + hgt, preserveAspectRatio: "none", "aria-hidden": true },
    h("title", null, t("sparkTitle")),
    h("line", { x1: 0, y1: hgt - 1, x2: w, y2: hgt - 1, className: "dsh-cb-spark-base" })),
    h("span", { className: "dsh-cb-spark-hint" }, t("sparkNone")))
}
    // F3/原型: data sparks carry the 36s window hint beside the line.
    const hint = h("span", { className: "dsh-cb-spark-hint" }, t("sparkHint"))
    const step = w / (pts.length - 1)
    const points = pts.map((p, i) => (i * step).toFixed(1) + "," + Math.max(1, hgt - Math.min(100, Math.max(0, p)) / 100 * hgt).toFixed(1)).join(" ")
    return h("span", { className: "dsh-cb-spark" + (tone !== "" ? " dsh-cb-meter-" + tone : ""), style: { width: w + "px", height: hgt + "px" } },
    h("svg", { width: w, height: hgt, viewBox: "0 0 " + w + " " + hgt, preserveAspectRatio: "none", "aria-hidden": true },
    h("title", null, t("sparkTitle")),
    h("polyline", { points, fill: "none", stroke: "currentColor", strokeWidth: 1.5 })),
    hint)
}

    /**
     * Instrument card for one subagent (P10 slimmed): role row, hero +
     * sparkline + meter (P3), single meta block with the P7 task row, and the
     * S1 operation row when applicable. Whole card opens the P2 drawer.
     * frameAgent (S2 replay) drives health/pct from the snapshot frame.
     */
    function StatusCard({ t, entry, values, now, frameAgent, nowCard, trees, eventEntries, onOpen, onLocateTask, poke, sessions }) {
    const timing = values.subagentTiming
    const stageIdx = ROLE_STAGE[entryRole(entry)]
    const health = frameAgent ? (frameAgent.health ?? "unknown") : deriveHealth(timing, now)
    const onStage = frameAgent ? frameAgent.health != null : isOnStage(timing)
    const running = !frameAgent && !!(timing && timing.active && typeof timing.active.since === "number")
    let action
    let elapsed = "—"
    let actionRun = false
    if (frameAgent) {
    action = "—"
} else if (!onStage) {
    action = "—"
} else if (health === "failed") {
    action = t("actionFailed")
} else if (health === "stalled" && typeof timing.active?.through === "number") {
    action = t("actionIdle", { m: fmtDuration(now - timing.active.through) })
} else if (running) {
    action = t("actionRunning", { m: fmtDuration(now - timing.active.since) })
    actionRun = true
    elapsed = fmtDuration(now - timing.active.since)
} else if (typeof timing?.lastTurnEndedAt === "number") {
    action = t("actionIdle", { m: fmtDuration(now - timing.lastTurnEndedAt) })
} else {
    action = "—"
}
    const pct = frameAgent ? (Number.isFinite(frameAgent.pct) ? Math.min(999, Math.round(frameAgent.pct)) : null) : contextPctOf(values, onStage)
    const tone = contextMeterTone(pct)
    const healthKey = { normal: "healthNormal", stalled: "healthStalled", failed: "healthFailed" }[health] ?? "healthUnknown"
    const healthText = onStage ? t(healthKey) : t("standby")
    const stateClass = onStage ? " dsh-cb-card-" + (health === "stalled" || health === "failed" ? health : "live") : ""
    const dimmed = onStage ? "" : " dsh-cb-card-off"
    const hlClass = viewState.highlightAgentId === entry.id && (health === "stalled" || health === "failed") ? " dsh-cb-card-hl-" + health : ""
    // F6: halo on the current-stage card (amber accent-dim; no red glow for alerts).
    const nowClass = nowCard ? " dsh-cb-now-card" : ""
    // F5: hero flash while the 600ms window is live (frame/standby never flash).
    const heroFlash = !frameAgent && pct !== null && flashIfChanged("hero-" + entry.id, pct) ? " dsh-cb-flash" : ""
    const task = assignedTaskOf(entry, trees, eventEntries)
    let lastAction = null
    try {
      const src = sessions?.binding?.(entry.id)?.eventSource?.getSnapshot?.()
      const rows = collabRowsOf(src?.entries ?? null, t)
      if (rows.length > 0) lastAction = truncate(rows[0].text, 54)
    } catch { lastAction = null }
    let activity = { k: 'idle', label: 'IDLE', text: onStage ? (action !== '—' ? action : '等待任务') : '未上场 · 等待发起' }
    if (task !== null && (running || task.status === 'active')) {
      activity = { k: 'run', label: 'RUN', text: '正在执行：' + truncate(String(task.title ?? ''), 54) }
    } else if (running) {
      activity = { k: 'run', label: 'RUN', text: lastAction ? '正在执行：' + lastAction : '正在执行：活跃 turn' }
    } else if (health === 'stalled') {
      activity = { k: 'stalled', label: 'STALL', text: '停滞：' + (action !== '—' ? action : '无投影推进') }
    } else if (health === 'failed') {
      activity = { k: 'ended', label: 'ENDED', text: '未正常结束：会话中断' }
    } else if (onStage && lastAction) {
      activity = { k: 'idle', label: 'IDLE', text: '最近动作：' + lastAction }
    }
    return h("div", {
    className: "dsh-cb-card" + stateClass + dimmed + hlClass + nowClass,
    "data-agent-id": entry.id,
    role: "button",
    tabIndex: 0,
    onClick: () => onOpen(entry.id),
    onKeyDown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(entry.id) } },
    },
    h("div", { className: "dsh-cb-card-top" },
    h("span", { className: "dsh-cb-dot dsh-cb-dot-" + dotKey(health, onStage), "aria-hidden": true }),
    h("span", { className: "dsh-cb-name", title: childName(entry) }, childName(entry)),
    h("span", {
      className: "dsh-cb-health dsh-cb-health-" + dotKey(health, onStage),
      title: health === "failed" ? t("healthFailedTip") : (health === "stalled" ? t("healthStalledTip") : undefined),
    },
    healthText,
    // F7: thinking wave — stalled only; gone when recovered/failed.
    health === "stalled" ? h("span", { className: "dsh-cb-wave", "aria-hidden": true }, h("i"), h("i"), h("i")) : null),
    h("span", { className: "dsh-cb-card-open", title: t("openDetail"), "aria-hidden": true }, "›"),
    ),
    h("div", { className: "dsh-cb-activity dsh-cb-activity-" + activity.k, title: activity.text },
      h("i", { "aria-hidden": true }),
      h("span", { className: "dsh-cb-activity-k" }, activity.label),
      h("span", { className: "dsh-cb-activity-t" }, activity.text)),
    h("div", { className: "dsh-cb-card-details" },
    (pct !== null && pct > 0) || running
    ? h("div", { className: "dsh-cb-hero", title: t("contextTip") },
    h("div", { className: "dsh-cb-hero-label" }, t("labelContextBar")),
    h("div", { className: "dsh-cb-hero-value" },
    h("span", { className: "dsh-cb-hero-num" + (tone !== "" ? " dsh-cb-meter-" + tone : "") },
    pct !== null ? pct + "%" : "—"),
    !frameAgent ? h("span", { className: "dsh-cb-hero-aux" },
    fmtTokens((values.contextPressure && (values.contextPressure.projectedTokens ?? values.contextPressure.pressureTokens)) ?? null) + " / " + fmtTokens((values.contextPressure && values.contextPressure.contextWindow) ?? null)) : null,
    ),
    Sparkline({ t, samples: samplesOf(entry.id), tone, width: 60, height: 20 }),
    pct !== null ? CapacitySlots({ t, pct, tone }) : null,
    )
    : null,
    h("div", { className: "dsh-cb-meta" },
    h("div", { className: "dsh-cb-meta-task" },
    task !== null
    ? h(Fragment, null,
      h("span", { className: "dsh-cb-meta-k" }, t("taskRow")),
      h("span", { className: "dsh-cb-task-chip", title: String(task.note ?? task.title ?? ""),
      onClick: e => { e.stopPropagation(); onLocateTask(task) } }, "▸ " + String(task.title ?? "")))
    : null),
    actionRun || health === 'stalled'
    ? h("div", { className: "dsh-cb-meta-main" },
      h("span", { className: "dsh-cb-m" },
      h("span", { className: "dsh-cb-meta-k" }, t("labelAction")),
      h("span", { className: "dsh-cb-meta-v" + (health === "normal" ? " dsh-cb-meta-v-run" : "") }, action)),
      running
      ? h("span", { className: "dsh-cb-m" },
        h("span", { className: "dsh-cb-meta-k" }, t("labelElapsed")),
        h("span", { className: "dsh-cb-meta-v" }, elapsed))
      : null)
    : null),
    // Operations live in the Agent details drawer so every card keeps the same height.
    ),
    )
}

    /** F8: 20×20 brand logo — 1px square frame (currentColor) + three amber
     * bars in the 6/10/14 ladder; running state lights them in sequence. */
    function Logo({ running }) {
      return h("svg", { className: "dsh-cb-logo" + (running ? " dsh-cb-logo-run" : ""), viewBox: "0 0 24 24", width: 20, height: 20, "aria-hidden": true },
        h("rect", { className: "dsh-cb-logo-frame", x: 1.5, y: 1.5, width: 21, height: 21 }),
        h("rect", { className: "dsh-cb-logo-bar b1", x: 6, y: 13, width: 3.5, height: 6 }),
        h("rect", { className: "dsh-cb-logo-bar b2", x: 10.25, y: 9, width: 3.5, height: 10 }),
        h("rect", { className: "dsh-cb-logo-bar b3", x: 14.5, y: 5, width: 3.5, height: 14 }))
    }

    /**
     * F13/V6: horizontal card wall — every agent card lives in ONE nowrap
     * band ordered by stage; done-stage cards collapse to 44px card rails
     * (P1 form + alert rail); 24px SVG flow connectors sit between
     * neighbours (F2); the stage↔agent mapping is expressed by the card
     * badges (A19). frame !== null drives states from the replay frame.
     */
    function FlowLink({ prev, item, cur }) {
      const cls = ["dsh-cb-flow"]
      if (prev.kind === "req" || item.kind === "flex" || prev.kind === "flex") {
        // 需求/机动 neighbours stay static (PRD F2).
        cls.push("still")
      } else if (prev.stageIdx < cur) {
        cls.push("seg-done")
      } else if (prev.stageIdx === cur) {
        // 当前阶段 → 下一阶段:琥珀加速 (F2/A12 例外)。
        cls.push("fast")
      }
      return h("span", { className: cls.join(" "), "aria-hidden": true },
        h("svg", { viewBox: "0 0 24 8" }, h("line", { x1: 0, y1: 4, x2: 24, y2: 4 })))
    }

    /** One wall cell: optional 44px strip (done/需求 collapse) + full content. */
    function Wrap({ wrapKey, done, collapsed, alert, stripName, stripDot, stripTime, stripLate, delayMs, enter, onExpand, t, children }) {
      const cls = ["dsh-cb-wrap"]
      if (done) cls.push("dsh-cb-wrap-done")
      if (collapsed) cls.push("dsh-cb-wrap-folded")
      if (alert) cls.push("dsh-cb-rail-" + alert)
      if (!collapsed) cls.push("dsh-cb-wrap-open")
      if (enter) cls.push("dsh-cb-enter")
      return h("div", { className: cls.join(" "), role: "listitem", key: wrapKey, style: delayMs !== undefined ? { animationDelay: delayMs + "ms" } : undefined },
        h("button", {
          className: "dsh-cb-strip",
          tabIndex: done ? 0 : -1,
          role: done ? "button" : undefined,
          "aria-label": stripName + " " + stripTime,
          title: done ? t("laneExpand") : undefined,
          onClick: done ? onExpand : undefined,
          onKeyDown: done ? e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onExpand() } } : undefined,
        },
          h("span", { className: "dsh-cb-dot dsh-cb-dot-" + stripDot, "aria-hidden": true }),
          h("span", { className: "dsh-cb-strip-name" }, stripName),
          h("span", { className: "dsh-cb-strip-time" + (stripLate ? " dsh-cb-late" : "") }, stripTime)),
        h("div", { className: "dsh-cb-wrap-full" }, children))
    }

    function CardWall({ stage, catalog, list, t, now, eventEntries, trees, onLocateTask, poke, frame, sessions }) {
      const enterMap = stageEnterMap(eventEntries)
      const cur = frame ? frame.stage : stage
      const frameAgentOf = entry => frame ? (frame.agents?.find(a => a.id === entry.id) ?? null) : null
      // F13: one horizontal band — 需求 placeholder first, roster agents in
      // stage order, 机动 agents last (V5 handling).
      const items = [{ kind: "req", key: "req", stageIdx: 0 }]
      for (const entry of catalog) {
        const st = ROLE_STAGE[entryRole(entry)]
        if (st !== undefined) items.push({ kind: "agent", key: entry.id, entry, stageIdx: st })
      }
      const children = []
      items.forEach((item, idx) => {
        if (idx > 0) children.push(FlowLink({ prev: items[idx - 1], item, cur }))
        const delayMs = wallEntered ? undefined : idx * 30
        const entering = !wallEntered && !seenAgents.has(item.key)
        if (item.kind === "req") {
          children.push(h(Wrap, {
            wrapKey: "req", done: true,
            collapsed: !viewState.expandedCards.has("req"),
            alert: null,
            stripName: "✓ " + STAGES[0],
            stripDot: "off",
            stripTime: "—",
            delayMs: entering ? delayMs : undefined,
            enter: entering,
            onExpand: () => { viewState.expandedCards.add("req"); poke() },
            t,
          },
            h("div", { className: "dsh-cb-ph" }, t("laneUser"))))
          return
        }
        const entry = item.entry
        const timing = frame ? null : list.projectionsBySession?.[entry.id]?.values?.subagentTiming
        const fa = frameAgentOf(entry)
        const health = fa ? (fa.health ?? "unknown") : deriveHealth(timing, now)
        const onStage = fa ? fa.health != null : isOnStage(timing)
        // 注意:stageIdx 为 null(机动)时不得参与 done 判定(null < n 的隐式转换陷阱)。
        const done = item.stageIdx !== null && item.stageIdx < cur
        const current = item.stageIdx === cur
        // standard roster agents always render as full cards (no collapse)
        const collapsed = false
        const alert = collapsed && (health === "failed" || health === "stalled") ? health : null
        const elapsed = stageElapsedOf(item.stageIdx, enterMap, cur, now)
        children.push(h(Wrap, {
          wrapKey: entry.id,
          done,
          collapsed,
          alert,
          stripName: "✓ " + STAGES[item.stageIdx],
          stripDot: dotKey(health, onStage),
          stripTime: elapsed !== null ? fmtDuration(elapsed) : "—",
          stripLate: elapsed !== null && elapsed > STAGE_TIME_WARN_MS,
          delayMs: entering ? delayMs : undefined,
          enter: entering,
          onExpand: () => { viewState.expandedCards.add(entry.id); poke() },
          t,
        },
          h(StatusCard, {
            key: entry.id, t, entry,
            values: list.projectionsBySession?.[entry.id]?.values ?? {},
            frameAgent: fa,
            nowCard: current,
            trees, eventEntries,
            now, onOpen: id => { viewState.drawerAgentId = id; poke() },
            onLocateTask, poke, sessions,
          })))
      })
      return h("div", { className: "dsh-cb-wall", role: "list", "aria-label": "pipeline" }, children)
    }

    /** Standard-UI: non-roster (flex) agents live in a right-side rail, hidden until clicked. */
    function FlexRail({ t, catalog, list, now, trees, eventEntries, onLocateTask, poke, frame, sessions }) {
      const flex = flexEntries(catalog)
      if (flex.length === 0) return null
      const open = viewState.flexOpen
      return h("div", { className: "dsh-cb-flexrail" + (open ? " open" : "") },
        h("button", {
          className: "dsh-cb-flex-tab",
          "aria-expanded": open ? "true" : "false",
          title: t("laneFlex"),
          onClick: () => { viewState.flexOpen = !viewState.flexOpen; poke() },
        },
          h("span", { className: "dsh-cb-flex-tab-dot", "aria-hidden": true }),
          h("span", { className: "dsh-cb-flex-tab-label" }, t("laneFlex")),
          h("span", { className: "dsh-cb-flex-tab-count" }, String(flex.length)),
          h("span", { className: "dsh-cb-flex-tab-chev", "aria-hidden": true }, open ? "›" : "‹")),
        h("div", { className: "dsh-cb-flex-panel" },
          flex.map(entry => {
            const fa = frame ? (frame.agents?.find(a => a.id === entry.id) ?? null) : null
            return h(StatusCard, {
              key: entry.id, t, entry,
              values: list.projectionsBySession?.[entry.id]?.values ?? {},
              frameAgent: fa,
              nowCard: false,
              trees, eventEntries, now,
              onOpen: id => { viewState.drawerAgentId = id; poke() },
              onLocateTask, poke, sessions,
            })
          })))
    }

    function TaskCard({ t, task, byId }) {
      const depth = taskDepth(task, byId)
      const badges = []
      if (task.status === "paused") badges.push({ text: t("treePaused") })
      if (task.status === "blocked") badges.push({ text: t("treeBlocked"), cls: "blocked" })
      if (task.status === "retired") badges.push({ text: t("treeRetired") })
      if (task.priority) badges.push({ text: task.priority })
      const donePair = Array.isArray(task.done) && task.done.length === 2 ? task.done[0] + "/" + task.done[1] : null
      const hl = viewState.highlightTaskId === task.id
      // F4: message-enter (rise 0.2s) — only for genuinely new tasks.
      const entering = !seenTaskIds.has(task.id)
      return h("div", {
        className: "dsh-cb-task" + (task.status === "blocked" ? " dsh-cb-task-blocked" : "") + (task.status === "retired" ? " dsh-cb-task-muted" : "") + (hl ? " dsh-cb-task-hl" : "") + (entering ? " dsh-cb-enter-fast" : ""),
        key: task.id,
        "data-task-id": task.id,
        style: { marginLeft: depth * 12 },
        title: task.note || task.description || task.title,
      },
        h("div", { className: "dsh-cb-task-head" },
          h("span", { className: "dsh-cb-tdot dsh-cb-tdot-" + (task.status || 'pending'), "aria-hidden": true }),
          h("div", { className: "dsh-cb-task-title" }, task.title)),
        h("div", { className: "dsh-cb-task-meta" },
          h("span", { className: "dsh-cb-task-badges" },
            badges.map(b => h("span", { key: b.text, className: "dsh-cb-tbadge" + (b.cls ? " dsh-cb-tbadge-" + b.cls : "") }, b.text))),
          donePair !== null ? h("span", { className: "dsh-cb-task-done" }, donePair) : null,
        ))
    }

    function TreeColumns({ t, tree }) {
      const allTasks = Array.isArray(tree.tasks) ? tree.tasks : []
      // Requirement-level filter never filters nodes inside the tree.
      const tasks = allTasks.slice()
      const doneCount = tasks.filter(task => task?.status === 'done' || task?.status === 'retired').length
      const pct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 100
      const byId = useMemo(() => new Map(allTasks.map(task => [task.id, task])), [tree])
      const columns = useMemo(() => {
        const cols = { todo: [], active: [], done: [] }
        for (const task of tasks) cols[taskColumn(task)].push(task)
        return cols
      }, [tree])
      const order = [["todo", t("colTodo")], ["active", t("colActive")], ["done", t("colDone")]]
      return h("div", { className: "dsh-cb-tree" },
        h("div", { className: "dsh-cb-tree-title" },
          h("span", { className: "dsh-cb-tree-name", title: tree.title }, tree.title),
          h("span", { className: "dsh-cb-tree-progress" }, doneCount + "/" + tasks.length),
          h("div", { className: "dsh-cb-tree-track", role: "progressbar", "aria-label": t("treeProgress"), "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100 },
            h("div", { className: "dsh-cb-tree-fill", style: { width: pct + "%" } })),
          h("span", { className: "dsh-cb-count" }, String(tasks.length))),
        h("div", { className: "dsh-cb-cols" },
            order.map(([key, label]) => h("div", { className: "dsh-cb-col", key },
              h("div", { className: "dsh-cb-col-title" }, label + " · " + columns[key].length),
              sortColumnTasks(columns[key], key).map(task => h(TaskCard, { key: task.id, t, task, byId })),
              columns[key].length === 0 ? h("div", { className: "dsh-cb-empty" }, "—") : null,
            )))
       )
    }

    /** Board log: `HH:MM  role  ›  content`, newest first, deepest layer. */
    /** V7/F1: semi-auto pipeline launcher (insertQuote into the composer). */
    function LauncherDialog({ t, status, text, onText, onFill, onCopy, onClose }) {
      const ready = text.trim().length > 0 && text.length <= 500
      return h('div', { className: 'dsh-cb-modal-overlay', onClick: onClose },
        h('div', { className: 'dsh-cb-modal', role: 'dialog', 'aria-label': t('launcherTitle'), onClick: e => e.stopPropagation() },
          h('div', { className: 'dsh-cb-modal-head' },
            h('span', { className: 'dsh-cb-modal-title' }, t('launcherTitle')),
            h('button', { className: 'dsh-cb-dw-close', 'aria-label': '×', onClick: onClose }, '×')),
          h('div', { className: 'dsh-cb-modal-sub' }, t('launcherSub')),
          h('textarea', {
            className: 'dsh-cb-modal-textarea',
            placeholder: t('launcherPlaceholder'),
            value: text,
            maxLength: 500,
            rows: 4,
            onChange: e => onText(String(e.target.value ?? ''))
          }),
          status === 'fail' ? h('div', { className: 'dsh-cb-modal-fail' }, t('launcherFail')) : null,
          h('div', { className: 'dsh-cb-modal-actions' },
            h('button', { className: 'dsh-cb-modal-primary', disabled: !ready && status !== 'done', onClick: onFill },
              status === 'done' ? t('launcherDone') : t('launcherFill')),
            status === 'fail' && ready ? h('button', { className: 'dsh-cb-modal-secondary', onClick: onCopy }, t('launcherCopy')) : null,
            h('button', { className: 'dsh-cb-modal-secondary', onClick: onClose }, t('cancel'))),
          h('div', { className: 'dsh-cb-modal-note' }, t('launcherMode'))))
    }

    /** V2: one-line furnace status derived from real requirements and agent health. */
    function FurnaceStatus({ t, trees, catalog, list, now, stage }) {
      const active = (Array.isArray(trees) ? trees.slice().reverse() : []).find(tree => treeModeOf(tree) === 'active')
      const activeTasks = Array.isArray(active?.tasks) ? active.tasks : []
      const blocked = activeTasks.find(task => task?.status === 'blocked')
      const next = activeTasks.find(task => task?.status === 'active' || task?.status === 'pending')
      let stuck = null
      const broken = []
      let running = false
      for (const entry of catalog) {
        const timing = list?.projectionsBySession?.[entry.id]?.values?.subagentTiming
        if (timing?.active && typeof timing.active.since === 'number') running = true
        const health = deriveHealth(timing, now)
        if (health === 'stalled' || health === 'failed') broken.push(childName(entry))
      }
      if (broken.length === 1) stuck = broken[0] + ' · 会话中断'
      else if (broken.length > 1) stuck = broken.length + ' 个角色会话中断'
      const idle = !active && !running && !stuck && !blocked
      return h("div", { className: "dsh-cb-furnace" + (idle ? " dsh-cb-furnace-idle" : ""), role: "status" },
        idle
          ? h("span", { className: "dsh-cb-furnace-tip" }, t("furnaceIdle"))
          : h(Fragment, null,
            h("span", { className: "dsh-cb-furnace-seg" },
              h("span", { className: "dsh-cb-furnace-k" }, t("furnaceNow")),
              h("span", { className: "dsh-cb-furnace-v" }, active ? String(active.title ?? '') : t("furnaceEnded"))),
            (stuck || blocked)
            ? h("span", { className: "dsh-cb-furnace-seg dsh-cb-furnace-alert" },
              h("span", { className: "dsh-cb-furnace-k" }, t("furnaceStuck")),
              h("span", { className: "dsh-cb-furnace-v" }, stuck || blocked.title))
            : null,
            next
            ? h("span", { className: "dsh-cb-furnace-seg" },
              h("span", { className: "dsh-cb-furnace-k" }, t("furnaceNext")),
              h("span", { className: "dsh-cb-furnace-v" }, String(next.title ?? '')))
            : null))
    }
    /** V7/F2: per-stage cumulative durations + bottleneck highlight. */
    function StageDuration({ t, entries, stage, folded, onToggle }) {
      const d = stageDurations(entries, stage)
      const maxMs = d.bottleneck !== null ? d.rows[d.bottleneck]?.ms ?? 0 : 0
      return h('section', { className: 'dsh-cb-duration' },
        h('div', { className: 'dsh-cb-duration-head' },
          h('button', { className: 'dsh-cb-duration-toggle', 'aria-expanded': folded ? 'false' : 'true', onClick: onToggle },
            t('durationTitle') + (folded ? ' ▸' : ' ▾')),
          d.totalMs > 0 && d.bottleneck !== null
            ? h('span', { className: 'dsh-cb-duration-total' },
              t('durationTotal', { m: fmtDuration(d.totalMs), stage: STAGES[d.bottleneck], d: fmtDuration(maxMs) }))
            : null),
        folded ? null : h('div', { className: 'dsh-cb-duration-rows' },
          d.rows.map(row => h('div', { className: 'dsh-cb-duration-row', key: row.label },
            h('span', { className: 'dsh-cb-duration-name' }, row.label),
            h('div', { className: 'dsh-cb-duration-track' },
              row.ms !== null && maxMs > 0 ? h('div', {
                className: 'dsh-cb-duration-bar' + (row.idx === d.bottleneck ? ' dsh-cb-duration-bottleneck' : ''),
                style: { width: Math.max(2, Math.round((row.ms / maxMs) * 100)) + '%' }
              }) : null),
            h('span', { className: 'dsh-cb-duration-ms' }, row.ms !== null ? fmtDuration(row.ms) : '—'),
            row.idx === d.bottleneck ? h('span', { className: 'dsh-cb-duration-badge' }, t('durationBottleneck')) : null,
            row.running && row.idx !== d.bottleneck ? h('span', { className: 'dsh-cb-duration-run' }, t('durationRunning')) : null))))
    }

    /** V7/F5: pure inline SVG dependency graph with cycle & dangling detection. */
    function DepGraph({ t, tree, onLocate }) {
      const allTasks = Array.isArray(tree?.tasks) ? tree.tasks : []
      const tasks = allTasks.slice()
      const byId = new Map(tasks.map(x => [x.id, x]))
      const deps = new Map(tasks.map(x => [x.id, dependsOf(x)]))
      const layer = new Map(), cyclic = new Set()
      let guard = 0
      while (layer.size < tasks.length && guard++ < tasks.length + 2) {
        let changed = false
        for (const task of tasks) {
          if (layer.has(task.id)) continue
          const ds = deps.get(task.id) ?? []
          if (ds.every(id => layer.has(id))) {
            layer.set(task.id, ds.length ? Math.max(...ds.map(id => layer.get(id))) + 1 : 0)
            changed = true
          }
        }
        if (!changed) break
      }
      for (const task of tasks) if (!layer.has(task.id)) { layer.set(task.id, 0); cyclic.add(task.id) }
      const groups = new Map()
      for (const task of tasks) {
        const l = layer.get(task.id) ?? 0
        if (!groups.has(l)) groups.set(l, [])
        groups.get(l).push(task)
      }
      const levels = [...groups.keys()].sort((a, b) => a - b)
      const rowH = 38, colW = 210, gap = 16
      const pos = new Map()
      levels.forEach((l, y) => (groups.get(l) ?? []).forEach((task, x) => pos.set(task.id, { x: x * colW, y: y * (rowH + gap) })))
      const height = Math.max(rowH, levels.length * (rowH + gap))
      const width = Math.max(colW, Math.max(0, ...[...groups.values()].map(g => g.length)) * colW)
      const colorOf = task => task.status === 'blocked' ? 'var(--cb-red)'
        : task.status === 'active' ? 'var(--cb-accent)'
        : task.status === 'done' ? 'var(--cb-green)' : 'var(--cb-border-active)'
      return h('div', { className: 'dsh-cb-depgraph' },
        cyclic.size > 0 ? h('div', { className: 'dsh-cb-dep-cycle' }, t('depCycle', { n: cyclic.size })) : null,
        h('svg', { className: 'dsh-cb-dep-svg', width: Math.max(width, 320), height, role: 'img', 'aria-label': t('taskGraph') },
          tasks.flatMap(task => (deps.get(task.id) ?? []).map(id => {
            const from = pos.get(id), to = pos.get(task.id)
            if (!from || !to) return null
            const dangling = !byId.has(id)
            const x1 = from.x + colW - 12, y1 = from.y + rowH / 2
            const x2 = to.x + 12, y2 = to.y + rowH / 2
            const mid = (x1 + x2) / 2
            return h('path', {
              key: task.id + '-' + id,
              d: 'M ' + x1 + ' ' + y1 + ' H ' + mid + ' V ' + y2 + ' H ' + x2,
              fill: 'none',
              stroke: dangling ? 'var(--cb-text-3)' : colorOf(task),
              'stroke-width': 1,
              'stroke-dasharray': dangling ? '3 3' : undefined,
            })
          })),
          tasks.map(task => {
            const p = pos.get(task.id) ?? { x: 0, y: 0 }
            return h('g', { key: task.id, className: 'dsh-cb-dep-node', onClick: () => onLocate(task) },
              h('rect', { x: p.x, y: p.y, width: colW - 16, height: rowH, fill: 'var(--cb-surface)', stroke: colorOf(task), 'stroke-width': cyclic.has(task.id) ? 2 : 1 }),
              h('circle', { cx: p.x + 12, cy: p.y + rowH / 2, r: 3, fill: colorOf(task) }),
              h('title', null, task.title),
              h('text', { x: p.x + 22, y: p.y + rowH / 2 + 4, fill: 'var(--cb-text)', 'font-size': 11, 'font-family': 'inherit' },
                truncate(task.title, 22)),
            )
          })))
    }

    /** V7/F3: progressive per-agent profile block inside the drawer. */
    function ProfileSection({ t, entry, entries }) {
      const s = agentStats(entry.id, entries)
      return h('div', { className: 'dsh-cb-dw-sec' },
        h('div', { className: 'dsh-cb-dw-k' }, t('profileTitle')),
        s.tasks < 3
          ? h('div', { className: 'dsh-cb-dw-placeholder' }, t('profileGrowing', { n: s.tasks }))
          : h('div', { className: 'dsh-cb-profile-grid' },
            [[t('profileTasks'), String(s.tasks)],
             [t('profileAvg'), s.avgMs !== null ? fmtDuration(s.avgMs) : '—'],
             [t('profileRework'), Math.round(s.rework * 100) + '%'],
             [t('profileFirstPass'), Math.round(s.firstPass * 100) + '%']].map(([k, v]) =>
              h('div', { className: 'dsh-cb-profile-item', key: k },
                h('div', { className: 'dsh-cb-dw-k' }, k),
                h('div', { className: 'dsh-cb-profile-v' }, v)))))
    }

    /** V7/F6: snapshot comparison dialog (progressive until >=2 snapshots). */
    function CompareDialog({ t, frames, onClose }) {
      const ready = frames.length >= 2
      const a = ready ? frames[0] : null, b = ready ? frames[frames.length - 1] : null
      const stageOf = f => f?.stage ?? 0
      const agentMap = f => new Map((f?.agents ?? []).map(x => [x.id, x]))
      const ma = agentMap(a), mb = agentMap(b)
      const statusChanges = ready ? [...new Set([...ma.keys(), ...mb.keys()])].map(id => {
        const x = ma.get(id), y = mb.get(id)
        const hx = x ? (x.health ?? 'unknown') : '—', hy = y ? (y.health ?? 'unknown') : '—'
        return hx === hy ? null : { id, from: hx, to: hy }
      }).filter(Boolean) : []
      return h('div', { className: 'dsh-cb-modal-overlay', onClick: onClose },
        h('div', { className: 'dsh-cb-modal', role: 'dialog', 'aria-label': t('compareTitle'), onClick: e => e.stopPropagation() },
          h('div', { className: 'dsh-cb-modal-head' },
            h('span', { className: 'dsh-cb-modal-title' }, t('compareTitle')),
            h('button', { className: 'dsh-cb-dw-close', 'aria-label': '×', onClick: onClose }, '×')),
          ready
            ? h('div', { className: 'dsh-cb-compare-body' },
              h('div', { className: 'dsh-cb-compare-row' },
                t('compareStage'), ' : ', STAGES[Math.min(stageOf(a), STAGES.length - 1)], ' → ', STAGES[Math.min(stageOf(b), STAGES.length - 1)]),
              statusChanges.length === 0
                ? h('div', { className: 'dsh-cb-dw-placeholder' }, '—')
                : statusChanges.map(c => h('div', { className: 'dsh-cb-compare-row', key: c.id },
                  String(c.id), ' : ', String(c.from), ' → ', String(c.to))))
            : h('div', { className: 'dsh-cb-modal-sub' }, t('compareGrowing', { n: frames.length }))))
    }
    /** Board log: append-only, deepest layer. */
    function LogColumn({ t, rows, logRef, query }) {
      return h("div", { className: "dsh-cb-log", ref: logRef },
        rows.length === 0
          ? h("div", { className: "dsh-cb-empty" }, query ? t("logEmptyQuery") : t("emptyLog"))
          : rows.map((row, idx) => h("div", {
            className: "dsh-cb-log-row" + (!seenLogSeqs.has(row.seq) ? " dsh-cb-enter-fast" : ""),
            key: row.seq,
            style: !seenLogSeqs.has(row.seq) ? { animationDelay: (idx * 20) + "ms" } : undefined,
          },
            h("span", { className: "dsh-cb-log-time" }, clockOf(row.time)),
            h("span", { className: "dsh-cb-log-role", title: row.role }, roleDisplay(row.role)),
            h("span", { className: "dsh-cb-log-gt", "aria-hidden": true }, "›"),
            h("span", { className: "dsh-cb-log-text", title: row.text }, row.text),
          )),
      )
    }

    /**
     * P2: card drawer. Instant open/swap (no transition), × / mask / Esc close,
     * page scroll untouched. Read-only: no operation controls except the S1
     * action row at the bottom (fail/stalled continuable agents only).
     */
    function Drawer({ t, entry, values, now, sessions, eventEntries, trees, poke, onClose }) {
    const timing = values.subagentTiming
    const health = deriveHealth(timing, now)
    const onStage = isOnStage(timing)
    const stageIdx = ROLE_STAGE[entryRole(entry)]
    const pct = contextPctOf(values, onStage)
    const tone = contextMeterTone(pct)
    const running = !!(timing && timing.active && typeof timing.active.since === "number")
    const turnNow = running ? fmtDuration(now - timing.active.since) : "—"
    const totalMs = timing && (timing.totalDurationMs ?? timing.durationMs ?? timing.settledMs)
    const turnTotal = Number.isFinite(totalMs) ? fmtDuration(totalMs) : "—"
    let srcEntries = null
    try { srcEntries = sessions?.binding?.(entry.id)?.eventSource?.getSnapshot?.()?.entries ?? null } catch { srcEntries = null }
    const rows = collabRowsOf(srcEntries, t)
    // S3: split by the turn boundary (active turn start / last turn start),
    // not by row count.
    const turnStart = running
      ? (timing.active && typeof timing.active.since === "number" ? timing.active.since : null)
      : (timing && typeof timing.lastTurnStartedAt === "number" ? timing.lastTurnStartedAt : null)
    const current = (turnStart !== null ? rows.filter(row => row.time >= turnStart) : []).slice(0, DRAWER_ROWS)
    const history = (turnStart !== null ? rows.filter(row => row.time < turnStart) : rows).slice(0, DRAWER_ROWS)
    const rowList = list => list.length === 0
    ? h("div", { className: "dsh-cb-dw-placeholder" }, "—")
    : list.map(row => h("div", { className: "dsh-cb-dw-row", key: row.seq },
    h("span", { className: "dsh-cb-dw-time" }, fmtClockSec(row.time)),
    h("span", { className: "dsh-cb-dw-gt", "aria-hidden": true }, "›"),
    h("span", { className: "dsh-cb-dw-text", title: row.text }, row.text)))
    const healthKey = { normal: "healthNormal", stalled: "healthStalled", failed: "healthFailed" }[health] ?? "healthUnknown"
    const healthText = onStage ? t(healthKey) : t("standby")
    return h("div", { className: "dsh-cb-drawer-overlay", onClick: onClose },
    h("div", { className: "dsh-cb-drawer", role: "dialog", "aria-label": childName(entry),
    onClick: e => e.stopPropagation() },
    h("div", { className: "dsh-cb-dw-kicker" }, t("agentDetail")),
    h("div", { className: "dsh-cb-dw-head" },
    h("span", { className: "dsh-cb-dot dsh-cb-dot-" + dotKey(health, onStage), "aria-hidden": true }),
    h("span", { className: "dsh-cb-dw-name" }, childName(entry)),
    stageIdx !== undefined ? h("span", { className: "dsh-cb-dw-badge" }, STAGES[stageIdx]) : null,
    h("span", { className: "dsh-cb-health dsh-cb-health-" + dotKey(health, onStage) }, healthText),
    h("button", { className: "dsh-cb-dw-close", "aria-label": "×", title: "×", onClick: onClose }, "×")),
    h("div", { className: "dsh-cb-dw-sec" },
    h("div", { className: "dsh-cb-dw-k" }, t("drawerTurns")),
    h("div", { className: "dsh-cb-dw-note" }, t("drawerNote")),
    rowList(current)),
    h("div", { className: "dsh-cb-dw-sec" },
    h("div", { className: "dsh-cb-dw-k" }, t("drawerHistory")),
    rowList(history)),
    h("div", { className: "dsh-cb-dw-sec" },
    h("div", { className: "dsh-cb-dw-k" }, t("drawerContext")),
    h("div", { className: "dsh-cb-dw-hero" },
    h("span", { className: "dsh-cb-hero-num" + (tone !== "" ? " dsh-cb-meter-" + tone : "") },
    pct !== null ? pct + "%" : "—"),
    pct !== null ? h("span", { className: "dsh-cb-hero-aux" },
    fmtTokens((values.contextPressure && (values.contextPressure.projectedTokens ?? values.contextPressure.pressureTokens)) ?? null) + " / " + fmtTokens((values.contextPressure && values.contextPressure.contextWindow) ?? null)) : null),
    Sparkline({ t, samples: samplesOf(entry.id), tone, width: 120, height: 24 }),
    pct !== null ? CapacitySlots({ t, pct, tone }) : null),
    h("div", { className: "dsh-cb-dw-sec" },
    h("div", { className: "dsh-cb-dw-k" }, t("drawerElapsed")),
    h("div", { className: "dsh-cb-dw-kv" },
    h("span", { className: "dsh-cb-dw-k2" }, t("drawerTurnNow")),
    h("span", { className: "dsh-cb-dw-v" }, turnNow)),
    h("div", { className: "dsh-cb-dw-kv" },
    h("span", { className: "dsh-cb-dw-k2" }, t("drawerTurnTotal")),
    h("span", { className: "dsh-cb-dw-v" }, turnTotal))),
    h("div", { className: "dsh-cb-dw-sec" },
    h("div", { className: "dsh-cb-dw-k" }, t("drawerDeliver")),
    ProfileSection({ t, entry: entry, entries: eventEntries || [] }),
    h("div", { className: "dsh-cb-dw-placeholder" }, t("drawerPending")),
    h("div", { className: "dsh-cb-dw-placeholder" }, t("drawerPending")),
    h("div", { className: "dsh-cb-dw-placeholder" }, t("drawerPending"))),
    ))
}

    /** P8: top metric strip (tokens in/out over direct children; cost has no source). */
    function MetricBar({ t, catalog, list }) {
    if (!Array.isArray(catalog) || catalog.length === 0) return null
    let tin = null
    let tout = null
    for (const entry of catalog) {
    // D1: primary source is the tokenUsage projection (zod-schema verified:
    // totals.uncachedInputTokens / totals.outputTokens); the legacy
    // subagentTiming.usage candidates remain as a downgrade chain.
    const totals = list.projectionsBySession?.[entry.id]?.values?.tokenUsage?.totals
    const legacy = list.projectionsBySession?.[entry.id]?.values?.subagentTiming?.usage
    const i = usageNum(totals, ["uncachedInputTokens", "input", "inputTokens", "promptTokens"])
      ?? usageNum(legacy, ["input", "inputTokens", "promptTokens"])
    const o = usageNum(totals, ["outputTokens", "output", "completionTokens"])
      ?? usageNum(legacy, ["output", "outputTokens", "completionTokens"])
    if (i !== null) tin = (tin ?? 0) + i
    if (o !== null) tout = (tout ?? 0) + o
}
    // V2: hide empty metric strip; cost has no data source and is never shown.
    if (tin === null && tout === null) return null
    // F5: flash while the 600ms window is live after a value change.
    const inFlash = tin !== null && flashIfChanged("metric-in", tin) ? " dsh-cb-flash" : ""
    const outFlash = tout !== null && flashIfChanged("metric-out", tout) ? " dsh-cb-flash" : ""
    return h("div", { className: "dsh-cb-metrics" },
    tin !== null ? h("div", { className: "dsh-cb-metric" },
    h("span", { className: "dsh-cb-metric-k" }, t("metricsIn")),
    h("span", { className: "dsh-cb-metric-v" + inFlash }, fmtTokens(tin))) : null,
    tout !== null ? h("div", { className: "dsh-cb-metric" },
    h("span", { className: "dsh-cb-metric-k" }, t("metricsOut")),
    h("span", { className: "dsh-cb-metric-v" + outFlash }, fmtTokens(tout))) : null)
}

    /**
     * S2: snapshot frames from .kanban/snapshots/<session-id>/ via workspaceFiles.
     * Tries the absolute <workspace>/… path first and falls back to the
     * workspace-relative spelling, remembering which mode worked (S1) so the
     * changes subscription watches the same directory.
     */
    async function loadSnapshots(wf, sessionId, absDir, relDir) {
    const attempt = async dir => {
    const listing = await wf.list(sessionId, { path: dir })
    const names = ((listing && listing.entries) ?? [])
    .map(e => ({ name: e.name ?? e.path ?? "", directory: e.type === "directory" || e.directory === true || e.kind === "directory" }))
    .filter(e => !e.directory && e.name.endsWith(".json"))
    .map(e => e.name)
    .sort()
    const frames = []
    for (const name of names) {
    const page = await wf.read(sessionId, { path: dir + "/" + name }, { offset: 1, limit: 5000 })
    try {
    const parsed = JSON.parse(page.text)
    if (Array.isArray(parsed)) frames.push(...parsed)
    else if (parsed && typeof parsed === "object") frames.push(parsed)
    } catch { /* malformed frame files are skipped */ }
}
    return frames
}
    let frames = null
    let dir = absDir
    try {
    frames = await attempt(absDir)
    } catch (error) {
    if (!relDir) throw error
    dir = relDir
    frames = await attempt(relDir)
}
    frames.sort((a, b) => (a.ts ?? 0) - (b.ts ?? 0))
    return { status: frames.length > 0 ? "ready" : "empty", frames, idx: 0, active: false, reason: "", dir }
}

    /** S2: top replay bar; renders the 暂无快照 placeholder without a channel/files. */
    function ReplayBar({ t, replay, onSeek, onExit, onCompare }) {
    const ready = replay.status === "ready" && replay.frames.length > 0
    const idx = Math.min(replay.idx, Math.max(0, replay.frames.length - 1))
    return h("div", { className: "dsh-cb-replay" },
    h("span", { className: "dsh-cb-replay-label" }, t("replayTitle")),
    ready
    ? h("div", { className: "dsh-cb-replay-ctl" },
    h("button", { className: "dsh-cb-op dsh-cb-replay-step", "aria-label": "◀",
    onClick: () => onSeek(Math.max(0, idx - 1)) }, "◀"),
    h("input", { type: "range", min: 0, max: replay.frames.length - 1, value: idx,
    "aria-label": t("replayTitle"),
    onChange: e => onSeek(Number(e.target.value)) }),
    h("button", { className: "dsh-cb-op dsh-cb-replay-step", "aria-label": "▶",
    onClick: () => onSeek(Math.min(replay.frames.length - 1, idx + 1)) }, "▶"),
    h("span", { className: "dsh-cb-replay-ts" }, fmtClockSec(replay.frames[idx]?.ts ?? 0)),
    h("span", { className: "dsh-cb-replay-count" }, (idx + 1) + "/" + replay.frames.length),
    replay.active
    ? h("button", { className: "dsh-cb-op", onClick: onExit }, t("replayLive"))
    : h("span", { className: "dsh-cb-count dsh-cb-count-acc" }, t("replayBadge")))
    : h("span", { className: "dsh-cb-replay-none" }, replay.status === "error" && replay.reason !== ""
    ? t("replayNone") + " (" + truncate(replay.reason, 40) + ")"
    : t("replayNone")),
    h("button", { className: "dsh-cb-op dsh-cb-replay-compare", onClick: onCompare }, t("compareBtn")))
}

    function KanbanView({ sessions, t, ...props }) {
      const [now, setNow] = useState(() => Date.now())
      const [dark, setDark] = useState(true)
      const [, tick] = useState(0)
      /** P5: re-render trigger for view-state writes (pure replay, no jitter). */
      const poke = useCallback(() => tick(n => n + 1), [])
      pokeRef = poke
      const listSubscribe = useCallback((cb) => sessions.list.subscribe(cb), [sessions])
      const listGetSnapshot = useCallback(() => sessions.list.getSnapshot(), [sessions])
      const list = useSyncExternalStore(listSubscribe, listGetSnapshot, listGetSnapshot)
      // Session-bound: the conversation.view slot carries the current session.
      const slotSessionId = typeof props.sessionId === "string" ? props.sessionId : ""
      const sessionId = slotSessionId !== "" ? slotSessionId : pickAutoSession(list)
      const values = (sessionId !== "" ? list.projectionsBySession?.[sessionId]?.values : undefined) ?? EMPTY_VALUES
      const catalog = Array.isArray(values.subagentCatalog) ? values.subagentCatalog : EMPTY_CATALOG
      const trees = Array.isArray(values.timeline?.trees) ? values.timeline.trees : null
      const eventWindow = useSessionEvents(sessions, sessionId)
      const eventEntries = eventWindow?.entries ?? null

      // Poll: refresh cold projections, sample the trend ring buffers, and
      // re-render so health, idle durations and the host-theme probe advance.
      // Dependencies stay narrow ([sessions, sessionId]): the store snapshot and
      // catalog are read through refs so a chatty store does not rebuild the
      // interval on every update (建2).
      const listRef = useRef(list)
      listRef.current = list
      const catalogRef = useRef(catalog)
      catalogRef.current = catalog
      // Session switch: clear the trend buffers and the session-scoped view
      // state (P5). Runs as an effect so the render body stays pure (S6).
      useEffect(() => {
        if (sparkSession !== sessionId) {
          sparkSession = sessionId
          sparkBuf.clear()
          resetSessionViewState()
          viewState.replay = { status: "none", frames: [], idx: 0, active: false, reason: "" }
          poke()
        }
      }, [sessionId, poke])
      useEffect(() => {
        const run = () => {
          setNow(Date.now())
          // Theme probe is cached: no state churn while the host theme is unchanged.
          setDark(prev => { const next = detectThemeDark(); return prev === next ? prev : next })
          const latest = listRef.current
          const ids = [sessionId]
          for (const entry of catalogRef.current) {
            if (entry && typeof entry.id === "string") ids.push(entry.id)
            const vals = latest.projectionsBySession?.[entry.id]?.values ?? EMPTY_VALUES
            pushSample(entry.id, contextPctOf(vals, isOnStage(vals.subagentTiming)))
          }
          for (const id of ids) {
            if (typeof id !== 'string' || id === '') continue
            const block = latest.projectionsBySession?.[id]
            if (block && (block.state === "ready" || block.state === "loading")) continue
            sessions.refreshProjections(id).catch(() => {})
          }
        }
        run()
        const timer = setInterval(run, POLL_MS)
        return () => clearInterval(timer)
      }, [sessions, sessionId])

      // P2: Esc closes the drawer (masked/× handled in the overlay markup).
      useEffect(() => {
        if (typeof document === "undefined") return
        const onKey = e => {
          if (e.key === "Escape" && viewState.drawerAgentId !== null) {
            viewState.drawerAgentId = null
            poke()
          }
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
      }, [poke])

      // S2: snapshot discovery + changes subscription (workspaceFiles, absolute path).
      useEffect(() => {
        const wf = remoteNs('workspaceFiles')
        const row = sessionId !== "" ? listRef.current.byId?.[sessionId] : null
        const cwd = row && typeof row.cwd === "string" && row.cwd !== "" ? row.cwd.replace(/\/+$/, "") : ""
        const absDir = cwd ? cwd + REPLAY_SNAP_DIR + sessionId : null
        // Root-relative spelling without the leading slash (S1 dual-mode).
        const relDir = cwd ? REPLAY_SNAP_DIR.replace(/^\//, "") + sessionId : null
        if (!wf || !absDir) {
          viewState.replay = { status: "none", frames: [], idx: 0, active: false, reason: "" }
          return
        }
        let cancelled = false
        let changesIter = null
        const refresh = () => {
          loadSnapshots(wf, sessionId, absDir, relDir).then(
            res => { if (!cancelled) { viewState.replay = res; poke() } },
            error => { if (!cancelled) { viewState.replay = { status: "error", frames: [], idx: 0, active: false, reason: error && error.message ? String(error.message) : String(error) }; poke() } })
        }
        refresh()
        ;(async () => {
          try {
            // Watch the absolute spelling first; fall back to relative when the
            // Host refuses it (S1: same dual-mode as the snapshot load).
            try {
              changesIter = wf.changes(sessionId, { path: absDir })
              for await (const frame of changesIter) {
                if (cancelled) break
                refresh()
              }
            } catch {
              if (cancelled) return
              changesIter = wf.changes(sessionId, { path: relDir })
              for await (const frame of changesIter) {
                if (cancelled) break
                refresh()
              }
            }
          } catch { /* watch unsupported: the initial load result stands */ }
        })()
        // Cleanup closes the stream iterator too (.return()), not just the flag.
        return () => {
          cancelled = true
          try { if (changesIter && typeof changesIter.return === "function") changesIter.return() } catch { /* already closed */ }
        }
      }, [sessionId, poke])

      const log = useMemo(() => buildLog(eventEntries, t), [eventEntries, t])
      const stage = useMemo(() => deriveStage(catalog, list), [catalog, list])
      const dur = useMemo(() => stageDurations(eventEntries, stage), [eventEntries, stage])
      const taskCount = trees !== null ? trees.reduce((sum, tree) => sum + (Array.isArray(tree.tasks) ? tree.tasks.length : 0), 0) : 0
      // Newest requirement first; filter at whole-tree level, never at node level.
      const displayTrees = trees === null ? null : trees.slice().reverse()
      const taskMode = taskFilterMode()
      const visibleTrees = displayTrees === null || taskMode === 'all'
        ? displayTrees
        : displayTrees.filter(tree => treeModeOf(tree) === taskMode)
      const taskCols = { todo: 0, active: 0, done: 0 }
      let visibleTaskCount = 0
      for (const tree of visibleTrees ?? []) for (const task of (Array.isArray(tree.tasks) ? tree.tasks : [])) { taskCols[taskColumn(task)]++; visibleTaskCount++ }
      const hasCollab = catalog.length > 0 || taskCount > 0 || log.length > 0
      const stageCount = Math.min(STAGES.length, stage + 1) + "/" + STAGES.length

      // S2: the active frame drives wall states, dot colors and card values.
      const replay = viewState.replay
      const frame = replay.active && replay.status === "ready" ? replay.frames[Math.min(replay.idx, Math.max(0, replay.frames.length - 1))] : null
      // F3: LIVE while the session has data and no replay is running; IDLE otherwise.
      const live = sessionId !== "" && hasCollab && !replay.active

      // V7/F7: stream-new hint state machine. Pure client derivation over the
      // existing event stream (no projections, RPC, external deps or storage).
      const streamLive = sessionId !== "" && hasCollab && !replay.active && !viewState.compareOpen
      const allRows = useMemo(() => collabRowsOf(eventEntries, t), [eventEntries, t])
      const tRef = useRef(t)
      tRef.current = t
      const sessionIdRef = useRef(sessionId)
      sessionIdRef.current = sessionId
      const allRowsRef = useRef(null)
      allRowsRef.current = allRows
      const rootRef = useRef(null)
      const logNodeRef = useRef(null)
      /** Settle unread against untruncated rows by unique seq (E1: also at transitions). */
      const settleUnread = (rows) => {
        const list = Array.isArray(rows) ? rows : []
        const keep = seqsOf(list)
        if (!viewState.logVisible) {
          for (const row of list) {
            if (row.seq !== undefined && !viewState.accountedSeqs.has(row.seq)) {
              viewState.accountedSeqs.add(row.seq)
              viewState.unread++
            }
          }
        } else {
          for (const row of list) if (row.seq !== undefined) viewState.accountedSeqs.add(row.seq)
        }
        trimSeqSet(viewState.accountedSeqs, keep)
      }
      // Read the live event source at transition time (E1: no render needed),
      // using the CURRENT session (N1: no stale first-render sessionId closure).
      const latestEventEntries = () => {
        try { return sessions.binding(sessionIdRef.current)?.eventSource?.getSnapshot?.()?.entries ?? null } catch { return null }
      }
      const setLogVisible = (visible) => {
        if (viewState.logVisible === visible) return
        settleUnread(collabRowsOf(latestEventEntries(), tRef.current))
        viewState.logVisible = visible
        if (visible) {
          if (viewState.unread >= 1) viewState.streamNewShown = true
          // frozenRows stays non-null as the "supplement latest 15 silently"
          // sentinel until the next render consumes it.
        } else {
          viewState.frozenRows = viewState.shownRows
        }
        poke()
      }
      // B1/B2: callback ref fires only when .dsh-cb-log actually mounts,
      useEffect(() => () => disconnectLogObserver(), [])
      // unmounts or is replaced: no observer on empty sessions, fresh target.
      const logRef = useCallback((node) => {
        disconnectLogObserver()
        logNodeRef.current = node ?? null
        if (!node) return
        if (typeof IntersectionObserver !== 'function' || typeof document === 'undefined') return
        try {
          const root = rootRef.current || document.querySelector('.dsh-cb-root') || null
          const obs = new IntersectionObserver(entries => {
            for (const entry of entries) {
              if (!entry || entry.target !== node) continue
              const visible = entry.isIntersecting !== false && (entry.intersectionRatio === undefined || entry.intersectionRatio > 0)
              setLogVisible(visible)
            }
          }, { root, threshold: 0 })
          obs.observe(node)
          logObserver = obs
        } catch { /* headless: degrade to always visible */ }
      }, [])
      // Hidden: freeze rows and count unread per unique seq over untruncated
      // rows; visible: append directly and mark rows accounted; on recovery
      // supplement the latest 15 rows silently (no entrance animation).
      let shownLog
      if (!streamLive) {
        // B4/N3: absorb current rows and clear hint state WITHOUT rewriting
        // logVisible (IO stays authoritative); keep the latest-15 snapshot in
        // frozenRows so exiting replay while still hidden never blanks the log.
        for (const row of allRows) if (row.seq !== undefined) viewState.accountedSeqs.add(row.seq)
        trimSeqSet(viewState.accountedSeqs, seqsOf(allRows))
        viewState.unread = 0
        viewState.streamNewShown = false
        viewState.frozenRows = allRows.slice(0, LOG_LIMIT)
        viewState.pendingScrollToNewest = false
        shownLog = viewState.frozenRows
      } else if (!viewState.logVisible) {
        settleUnread(allRows)
        shownLog = viewState.frozenRows ?? []
      } else {
        settleUnread(allRows)
        shownLog = allRows.slice(0, LOG_LIMIT)
        if (viewState.frozenRows !== null) {
          for (const row of shownLog) seenLogSeqs.add(row.seq)
          viewState.frozenRows = null
        }
      }
      viewState.shownRows = shownLog
      const logQ = viewState.logQuery.trim().toLowerCase()
      const shownLogRows = logQ === '' ? shownLog : shownLog.filter(row =>
        String(row.text ?? '').toLowerCase().includes(logQ) || String(row.role ?? '').toLowerCase().includes(logQ))
      const clearStreamNew = () => {
        // B3/E5: restore visible state first, then scroll in a post-commit
        // effect against the newly supplemented top row (newest-first).
        viewState.logVisible = true
        viewState.frozenRows = null
        viewState.unread = 0
        viewState.streamNewShown = false
        viewState.pendingScrollToNewest = true
        const topRows = (allRowsRef.current ?? []).slice(0, LOG_LIMIT)
        for (const row of topRows) seenLogSeqs.add(row.seq)
        trimSeqSet(seenLogSeqs, seqsOf(topRows))
        poke()
      }
      useEffect(() => {
        if (!viewState.pendingScrollToNewest) return
        viewState.pendingScrollToNewest = false
        try {
          const logEl = logNodeRef.current || document.querySelector('.dsh-cb-log')
          const target = logEl?.querySelector?.('.dsh-cb-log-row') ?? logEl
          if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'nearest' })
          else if (logEl && typeof logEl.scrollIntoView === 'function') logEl.scrollIntoView({ block: 'nearest' })
        } catch { /* headless */ }
      })

      // F8: brand favicon (static dark data-URI), installed once.
      useEffect(() => { installFavicon() }, [])

      // F4: mark wall cards / log rows / tasks as seen AFTER the render so
      // entrance animations play exactly once (first paint + new items only).
      useEffect(() => {
        wallEntered = true
        seenAgents.add("req")
        for (const entry of catalog) seenAgents.add(entry.id)
        for (const row of shownLog) seenLogSeqs.add(row.seq)
        trimSeqSet(seenLogSeqs, seqsOf(shownLog))
        for (const tree of trees ?? []) for (const task of Array.isArray(tree.tasks) ? tree.tasks : []) seenTaskIds.add(task.id)
      })

      // F1: mirror the motion switch onto <body> (PRD A2 body.motion-off).
      useEffect(() => {
        try {
          if (typeof document !== "undefined" && document.body && document.body.classList) {
            document.body.classList.toggle("motion-off", !viewState.motion)
          }
        } catch { /* headless */ }
      }, [viewState.motion])
      // V7/F1: Esc closes any open modal.
      useEffect(() => {
        if (typeof document === 'undefined') return
        const onKey = e => {
          if (e.key === 'Escape' && (viewState.launcherOpen || viewState.compareOpen)) {
            viewState.launcherOpen = false
            viewState.compareOpen = false
            poke()
          }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
      }, [poke])
      const fillLauncher = () => {
        const text = viewState.launcherText.trim()
        if (!text) return
        const ok = insertComposerText(text)
        viewState.launcherStatus = ok ? 'done' : 'fail'
        poke()
        if (ok) setTimeout(() => { viewState.launcherOpen = false; viewState.launcherText = ''; viewState.launcherStatus = 'idle'; poke() }, 1500)
      }
      const copyLauncher = () => {
        try { if (navigator && navigator.clipboard) navigator.clipboard.writeText(viewState.launcherText) } catch {}
      }

      const drawerEntry = viewState.drawerAgentId !== null
        ? catalog.find(entry => entry.id === viewState.drawerAgentId) ?? null
        : null
      const openAgent = entry => {
        // S5: if the target card sits collapsed (done stage), expand that
        // card first so scrollIntoView can actually reach it.
        const st = ROLE_STAGE[entryRole(entry)]
        if (st !== undefined && st < stage) viewState.expandedCards.add(entry.id)
        viewState.drawerAgentId = entry.id
        viewState.highlightAgentId = entry.id
        poke()
        try {
          const el = document.querySelector("[data-agent-id=\"" + entry.id + "\"]")
          if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" })
        } catch { /* headless */ }
        setTimeout(() => { viewState.highlightAgentId = null; poke() }, HIGHLIGHT_MS)
      }
      const locateTask = task => {
        const inVisible = (visibleTrees ?? []).some(tree => (Array.isArray(tree.tasks) ? tree.tasks : []).some(t => t.id === task.id))
        if (!inVisible) {
          viewState.taskShowAll = true
          viewState.taskDoneOnly = false
        }
        viewState.highlightTaskId = task.id
        poke()
        try {
          const el = document.querySelector("[data-task-id=\"" + task.id + "\"]")
          if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" })
        } catch { /* headless */ }
        setTimeout(() => { viewState.highlightTaskId = null; poke() }, HIGHLIGHT_MS)
      }

      return h("div", { className: "dsh-cb-root " + (dark ? "dsh-cb-dark" : "dsh-cb-light") + (viewState.dim ? " dsh-cb-dim" : "") + (viewState.motion ? "" : " motion-off"), ref: rootRef },
        h("style", null, STYLE),
        // B3: everything except the fixed drawer sits inside the filter wrapper.
        h("div", { className: "dsh-cb-dim-filter" + (viewState.dim ? " dsh-cb-dim-on" : "") },
          h("div", { className: "dsh-cb-header" },
            h(Logo, { running: live && viewState.motion }),
            h("span", { className: "dsh-cb-title" }, t("title")),
            h("span", { className: "dsh-cb-sys" }, "SYS // TELEMETRY"),
            dur.bottleneck !== null && dur.totalMs > 0
              ? h("span", { className: "dsh-cb-bottleneck", title: t("bottleneckTip", { stage: dur.rows[dur.bottleneck].label }) },
                  "BOTTLENECK · " + dur.rows[dur.bottleneck].label + " " + fmtDuration(dur.rows[dur.bottleneck].ms))
              : null,
            h("span", { className: "dsh-cb-live" + (live ? "" : " idle") },
              h("span", { className: "dsh-cb-dot " + (live ? "dsh-cb-dot-normal dsh-cb-live-dot" : "dsh-cb-dot-off"), "aria-hidden": true }),
              live ? "LIVE" : "IDLE"),
            h("span", { className: "dsh-cb-updated" }, sessionId !== "" ? t("refreshedAt", { time: clockOf(now) }) : ""),
            h("button", {
              className: "dsh-cb-motion-btn" + (viewState.motion ? " on" : ""),
              "aria-pressed": viewState.motion ? "true" : "false",
              "aria-label": t("motionToggle"),
              title: t("motionToggle"),
              onClick: () => { viewState.motion = !viewState.motion; writeMotion(viewState.motion); poke() },
            }, "⏯"),
            h("button", {
              className: "dsh-cb-dim-btn" + (viewState.dim ? " on" : ""),
              "aria-pressed": viewState.dim ? "true" : "false",
              "aria-label": t("dimToggle"),
              title: t("dimToggle"),
              onClick: () => { viewState.dim = !viewState.dim; writeDim(viewState.dim); poke() },
            }, "◐"),
            h('button', {
              className: 'dsh-cb-launch-btn',
              'aria-label': t('launcherBtn'),
              onClick: () => { viewState.launcherOpen = true; viewState.launcherStatus = 'idle'; poke() }
            }, t('launcherBtn')),
            ),
          sessionId === "" || !hasCollab
            ? h("div", { className: "dsh-cb-body" },
              h("div", { className: "dsh-cb-empty-box" },
                h("div", { className: "dsh-cb-empty-title" }, t("noSession")),
                h("div", { className: "dsh-cb-empty-sub" }, t("noSessionSub")),
                h("div", { className: "dsh-cb-empty-hint" }, t("noSessionHint"))))
            : h(Fragment, null,
              MetricBar({ t, catalog, list }),
              FurnaceStatus({ t, trees: visibleTrees, catalog, list, now, stage }),
              replay.status === 'ready'
                ? ReplayBar({ t, replay, onSeek: idx => { viewState.replay.idx = idx; viewState.replay.active = true; poke() }, onExit: () => { viewState.replay.active = false; poke() }, onCompare: () => { viewState.compareOpen = true; poke() } })
                : null,
              viewState.compareOpen ? CompareDialog({ t, frames: replay.frames, onClose: () => { viewState.compareOpen = false; poke() } }) : null,
              dur.totalMs > 0
                ? StageDuration({ t, entries: eventEntries, stage, folded: viewState.durationFolded, onToggle: () => { viewState.durationFolded = !viewState.durationFolded; poke() } })
                : null,
              h("div", { className: "dsh-cb-body" },
                h("section", { className: "dsh-cb-section" },
                  h("div", { className: "dsh-cb-section-label" },
                    t("sectionPipeline"),
                    h("span", { className: "dsh-cb-count dsh-cb-count-acc" }, stageCount)),
                  h("div", { className: "dsh-cb-pipe-row" },
                    CardWall({ stage, catalog, list, t, now, eventEntries, trees, onLocateTask: locateTask, poke, frame, sessions }),
                    FlexRail({ t, catalog, list, now, trees, eventEntries, onLocateTask: locateTask, poke, frame, sessions }))),
                h("section", { className: "dsh-cb-section" },
                  h("div", { className: "dsh-cb-section-label" },
                    t("sectionTasks"),
                    h('span', { className: 'dsh-cb-task-summary' },
                      t('colTodo') + ' ' + taskCols.todo + ' · ' + t('colActive') + ' ' + taskCols.active + ' · ' + t('colDone') + ' ' + taskCols.done),
                    h('span', { className: 'dsh-cb-view-switch' },
                      h('button', { className: taskMode === 'active' ? 'on' : '', onClick: () => { viewState.taskShowAll = false; viewState.taskDoneOnly = false; poke() } }, t('taskFocus')),
                      h('button', { className: taskMode === 'done' ? 'on' : '', onClick: () => { viewState.taskShowAll = false; viewState.taskDoneOnly = true; poke() } }, t('taskDoneOnly')),
                      h('button', { className: taskMode === 'all' ? 'on' : '', onClick: () => { viewState.taskShowAll = true; viewState.taskDoneOnly = false; poke() } }, t('taskShowAll')),
                      h('button', { className: viewState.taskView === 'cols' ? 'on' : '', onClick: () => { viewState.taskView = 'cols'; poke() } }, t('taskCols')),
                      h('button', { className: viewState.taskView === 'graph' ? 'on' : '', onClick: () => { viewState.taskView = 'graph'; viewState.taskShowAll = true; viewState.taskDoneOnly = false; poke() } }, t('taskGraph'))),
                    h("span", { className: "dsh-cb-count" }, String(visibleTaskCount))),
                   visibleTrees === null || visibleTrees.length === 0
                      ? h("div", { className: "dsh-cb-empty-section" }, t("emptyTasksCompact"))
                     : visibleTrees.map(tree => viewState.taskView === 'graph'
                       ? h(DepGraph, { key: tree.id, t, tree, onLocate: locateTask })
                        : h(TreeColumns, { key: tree.id, t, tree }))),
                h("section", { className: "dsh-cb-section" },
                  h("div", { className: "dsh-cb-section-label" },
                    t("sectionLog"),
                    h("span", { className: "dsh-cb-count" }, t("logCount", { n: shownLogRows.length })),
                    shownLogRows.length > 0 || viewState.logQuery !== '' ? h("input", {
                      className: "dsh-cb-log-search",
                      type: "search",
                      value: viewState.logQuery,
                      placeholder: t("logSearchPlaceholder"),
                      "aria-label": t("logSearch"),
                      onChange: e => { viewState.logQuery = String(e.target.value ?? ''); poke() },
                    }) : null,
                    viewState.logQuery !== ''
                      ? h("button", { className: "dsh-cb-log-clear", "aria-label": t("cancel"), title: t("cancel"), onClick: () => { viewState.logQuery = ''; poke() } }, "×")
                      : null),
                  h(LogColumn, { t, rows: shownLogRows, query: logQ, logRef }))))),
        // V7/F7: viewport-bottom hint lives outside .dsh-cb-dim-filter, same
        // fixed layer as Drawer (dim filter would create a fixed containing block).
        streamLive && viewState.streamNewShown && viewState.unread >= 1
          ? h('div', { className: 'dsh-cb-stream-new', role: 'status', 'aria-live': 'polite' },
              h('button', {
                type: 'button',
                className: 'dsh-cb-stream-new-btn',
                'aria-label': t('streamNew', { n: viewState.unread }),
                title: t('streamNew', { n: viewState.unread }),
                onClick: clearStreamNew,
              }, t('streamNew', { n: viewState.unread })))
          : null,
        drawerEntry !== null
          ? h(Drawer, {
            t,
            entry: drawerEntry,
            values: list.projectionsBySession?.[drawerEntry.id]?.values ?? {},
            now,
            sessions,
            eventEntries,
            trees,
            poke,
            onClose: () => { viewState.drawerAgentId = null; poke() },
          })
          : null,
        viewState.launcherOpen ? LauncherDialog({
          t,
          status: viewState.launcherStatus,
          text: viewState.launcherText,
          onText: v => { viewState.launcherText = v; poke() },
          onFill: fillLauncher,
          onCopy: copyLauncher,
          onClose: () => { viewState.launcherOpen = false; poke() }
        }) : null)
    }

    // ---- V5 stylesheet (V4.3 layout A base + enhancement layers) ----
    // Border budget (§3.4): header rule, card hairlines, badge outlines, status
    // rails, plus the LIGHT-theme card hairline exemption (--cb-card-line).
    // New V5 elements (rail, drawer, chips, metric cards, sparkline, replay
    // bar) reference v4 tokens only; transitions stay background/border-color
    // .15s; no keyframes.
    const STYLE = [
      '.dsh-cb-root{height:100%;box-sizing:border-box;overflow-y:auto;display:flex;flex-direction:column;background:var(--cb-bg);color:var(--cb-text);font-family:\'JetBrains Mono\',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;line-height:1.55;}',
      '.dsh-cb-root *{box-sizing:border-box;border-radius:0;}',
      '.dsh-cb-root::-webkit-scrollbar{width:5px;height:5px;}',
      '.dsh-cb-root::-webkit-scrollbar-track{background:transparent;}',
      '.dsh-cb-root::-webkit-scrollbar-thumb{background:var(--cb-border);}',
      '.dsh-cb-root::-webkit-scrollbar-thumb:hover{background:var(--cb-text);}',
      '.dsh-cb-root :focus-visible{outline:2px solid var(--cb-accent);outline-offset:2px;}',
      // F1: motion token layer — every animation-duration is scaled by
      // --cb-motion-scale; motion-off and prefers-reduced-motion BOTH zero it
      // and carry an animation/transition:none fallback (双写兜底,缺一不可).
      '.dsh-cb-root{--cb-motion-scale:1;--ease:cubic-bezier(.16,1,.3,1);}',
      '.dsh-cb-root.motion-off{--cb-motion-scale:0;}',
      'body.motion-off .dsh-cb-root{--cb-motion-scale:0;}',
      '.dsh-cb-root.motion-off *,.dsh-cb-root.motion-off *::before,.dsh-cb-root.motion-off *::after,body.motion-off .dsh-cb-root *,body.motion-off .dsh-cb-root *::before,body.motion-off .dsh-cb-root *::after{animation:none!important;transition:none!important;}',
      '@media (prefers-reduced-motion:reduce){.dsh-cb-root *,.dsh-cb-root *::before,.dsh-cb-root *::after{animation:none!important;transition:none!important;}}',
      // F1/§3: the 8 keyframes of the whole board (rise doubles as the
      // message-enter realization at 0.2s; no ninth keyframe is defined).
      '@keyframes rise{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}',
      '@keyframes pulse{0%,100%{opacity:.5;}50%{opacity:1;}}',
      '@keyframes pulse-dot{0%,100%{opacity:.3;}50%{opacity:1;}}',
      '@keyframes flow{to{stroke-dashoffset:-16;}}',
      '@keyframes halo{0%,100%{box-shadow:0 0 0 0 var(--cb-accent-dim);}50%{box-shadow:0 0 8px 2px var(--cb-accent-dim);}}',
      '@keyframes logo-run{0%,100%{opacity:.25;}33%{opacity:1;}}',
      '@keyframes wave{0%,100%{transform:scaleY(.4);opacity:.5;}50%{transform:scaleY(1);opacity:1;}}',
      '@keyframes flash{0%{color:var(--cb-flash-color,var(--cb-accent-text));background:var(--cb-flash-bg,var(--cb-accent-subtle));}100%{color:inherit;background:transparent;}}',
      '.dsh-cb-dark{--cb-bg:#070b14;--cb-bg-feed:#0b1220;--cb-surface:#0d1424;--cb-surface-hover:#142038;--cb-surface-active:#1c2c4a;--cb-border:#1e3152;--cb-border-active:#2d4a7a;--cb-card-line:#1e3152;--cb-card-line-hover:#2d4a7a;--cb-dot-ring:3px;--cb-text:#e6eefc;--cb-text-2:#9aadd0;--cb-text-3:#6b82ab;--cb-accent:#3b82f6;--cb-accent-text:#60a5fa;--cb-accent-dim:rgba(59,130,246,.18);--cb-accent-subtle:rgba(59,130,246,.10);--cb-green:#22c55e;--cb-green-glow:rgba(34,197,94,.12);--cb-yellow:#f59e0b;--cb-yellow-glow:rgba(245,158,11,.12);--cb-red:#f87171;--cb-red-glow:rgba(248,113,113,.12);--cb-grid:rgba(59,130,246,.06);}',
      '.dsh-cb-light{--cb-bg:#f4f8ff;--cb-bg-feed:#eaf1ff;--cb-surface:#ffffff;--cb-surface-hover:#f0f6ff;--cb-surface-active:#dbe7ff;--cb-border:#cddcf7;--cb-border-active:#93b4f0;--cb-card-line:#cddcf7;--cb-card-line-hover:#93b4f0;--cb-dot-ring:2px;--cb-text:#0f172a;--cb-text-2:#475569;--cb-text-3:#64748b;--cb-accent:#2563eb;--cb-accent-text:#1d4ed8;--cb-accent-dim:rgba(37,99,235,.16);--cb-accent-subtle:rgba(37,99,235,.08);--cb-green:#16a34a;--cb-green-glow:rgba(22,163,74,.10);--cb-yellow:#d97706;--cb-yellow-glow:rgba(217,119,6,.10);--cb-red:#dc2626;--cb-red-glow:rgba(220,38,38,.10);--cb-grid:rgba(37,99,235,.05);}',
      '@supports (background: color-mix(in srgb,#000 96%,#000)){.dsh-cb-dark{--cb-bg-feed:color-mix(in srgb,var(--dsw-alias-bg-base) 96%,#000);}}',
      '.dsh-cb-dim-filter{display:flex;flex-direction:column;flex:1;min-height:0;min-width:0;}',
      '.dsh-cb-dim-filter.dsh-cb-dim-on{filter:saturate(.55) brightness(.82);}',
      '.dsh-cb-dim.dsh-cb-dark{--cb-accent:#60a5fa;--cb-accent-text:#60a5fa;--cb-accent-subtle:rgba(96,165,250,.04);--cb-green:#4ade80;--cb-green-glow:rgba(74,222,128,.05);--cb-yellow:#fbbf24;--cb-yellow-glow:rgba(251,191,36,.05);--cb-red:#fca5a5;--cb-red-glow:rgba(252,165,165,.05);}',
      '.dsh-cb-dim.dsh-cb-light{--cb-accent:#1d4ed8;--cb-accent-text:#1d4ed8;--cb-accent-subtle:rgba(29,78,216,.04);--cb-green:#4e8a5f;--cb-green-glow:rgba(78,138,95,.04);--cb-yellow:#b45309;--cb-yellow-glow:rgba(180,83,9,.04);--cb-red:#b91c1c;--cb-red-glow:rgba(185,28,28,.04);}',
      // ① header: the only structural rule line on the page (+ P4 ◐ toggle)
      '.dsh-cb-header{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--cb-border);flex:none;}',
      '.dsh-cb-mark{color:var(--cb-accent);font-weight:700;}',
      '.dsh-cb-title{font-size:14px;font-weight:700;letter-spacing:1.5px;}',
      '.dsh-cb-updated{margin-left:auto;font-size:12px;color:var(--cb-text-3);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-dim-btn{flex:none;font-family:inherit;font-size:13px;line-height:1;background:none;border:1px solid transparent;color:var(--cb-text-2);padding:3px 7px;cursor:pointer;transition:background-color .15s,border-color .15s;}',
      '.dsh-cb-dim-btn:hover{background:var(--cb-surface-hover);}',
      '.dsh-cb-dim-btn.on{color:var(--cb-accent-text);border-color:var(--cb-accent);background:var(--cb-accent-subtle);}',
      '.dsh-cb-motion-btn{flex:none;font-family:inherit;font-size:13px;line-height:1;background:none;border:1px solid transparent;color:var(--cb-text-2);padding:3px 7px;cursor:pointer;transition:background-color .15s,border-color .15s;}',
      '.dsh-cb-motion-btn:hover{background:var(--cb-surface-hover);}',
      '.dsh-cb-motion-btn.on{color:var(--cb-accent-text);border-color:var(--cb-accent);background:var(--cb-accent-subtle);}',
      // F8 logo + F3 LIVE/IDLE badge
      '.dsh-cb-logo{width:20px;height:20px;flex:none;display:block;}',
      '.dsh-cb-logo-frame{stroke:var(--cb-text-2);fill:none;}',
      '.dsh-cb-logo-bar{fill:var(--cb-accent);}',
      '.dsh-cb-logo-run .dsh-cb-logo-bar{animation:logo-run calc(1.2s*var(--cb-motion-scale)) infinite;}',
      '.dsh-cb-logo-run .b2{animation-delay:calc(.4s*var(--cb-motion-scale));}',
      '.dsh-cb-logo-run .b3{animation-delay:calc(.8s*var(--cb-motion-scale));}',
      '.dsh-cb-live{display:flex;align-items:center;gap:6px;font-size:9px;font-weight:700;letter-spacing:1.5px;color:var(--cb-green);margin-left:4px;flex:none;}',
      '.dsh-cb-live.idle{color:var(--cb-text-3);}',
      '.dsh-cb-live .dsh-cb-live-dot{animation:pulse-dot calc(1.5s*var(--cb-motion-scale)) infinite;}',
      '.dsh-cb-live.idle .dsh-cb-live-dot{animation:none;}',
      // P8 metric strip: 44px, token sums, cost placeholder
      '.dsh-cb-metrics{display:flex;align-items:center;gap:24px;padding:10px 16px;border-bottom:1px solid var(--cb-border);flex:none;}',
      '.dsh-cb-metric{display:flex;flex-direction:column;gap:2px;min-width:0;}',
      '.dsh-cb-metric-k{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--cb-text-3);}',
      '.dsh-cb-metric-v{font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--cb-text);}',
      '.dsh-cb-metric-dim{color:var(--cb-text-3);}',
      // S2 replay bar
      '.dsh-cb-replay{display:flex;align-items:center;gap:10px;padding:8px 16px;border-bottom:1px solid var(--cb-border);flex:none;font-size:11px;}',
      '.dsh-cb-replay-label{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--cb-text-3);flex:none;}',
      '.dsh-cb-replay-ctl{display:flex;align-items:center;gap:8px;min-width:0;flex:1;}',
      '.dsh-cb-replay-ctl input[type=range]{flex:1;min-width:80px;accent-color:var(--cb-accent);}',
      '.dsh-cb-replay-ts{color:var(--cb-text-2);font-variant-numeric:tabular-nums;flex:none;}',
      '.dsh-cb-replay-count{color:var(--cb-text-3);font-variant-numeric:tabular-nums;flex:none;}',
      '.dsh-cb-replay-none{color:var(--cb-text-3);}',
      '.dsh-cb-body{display:flex;flex-direction:column;gap:14px;padding:14px 16px;flex:1;min-height:0;}',
      '.dsh-cb-section{display:flex;flex-direction:column;gap:12px;min-width:0;padding:12px 14px 14px;background:var(--cb-surface);border:1px solid var(--cb-border);transition:border-color .15s;animation:rise calc(.3s*var(--cb-motion-scale)) var(--ease) both;}',
      '.dsh-cb-section:hover{border-color:var(--cb-border-active);}',
      '.dsh-cb-section-label{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700;letter-spacing:1.5px;color:var(--cb-text);text-transform:uppercase;padding-bottom:10px;border-bottom:1px solid var(--cb-border);}',
      '.dsh-cb-section-label::before{content:"";width:3px;height:14px;background:var(--cb-accent);flex:none;}',
      '.dsh-cb-task-summary{font-size:10px;font-weight:600;letter-spacing:0;color:var(--cb-text-3);text-transform:none;font-variant-numeric:tabular-nums;}',
      '.dsh-cb-count{flex:none;font-size:10px;font-weight:600;background:var(--cb-surface);color:var(--cb-text-2);border:1px solid var(--cb-border);padding:0 6px;font-variant-numeric:tabular-nums;}',
      '.dsh-cb-count-acc{color:var(--cb-accent-text);border-color:var(--cb-accent);}',
      // shared status dot: identical classes/tokens in lane heads and card heads (F8)
      '.dsh-cb-dot{width:8px;height:8px;border-radius:50%;flex:none;}',
      '.dsh-cb-dot-normal{background:var(--cb-green);box-shadow:0 0 0 var(--cb-dot-ring) var(--cb-green-glow);}',
      '.dsh-cb-dot-stalled{background:var(--cb-yellow);box-shadow:0 0 0 var(--cb-dot-ring) var(--cb-yellow-glow);}',
      '.dsh-cb-dot-failed{background:var(--cb-red);box-shadow:0 0 0 var(--cb-dot-ring) var(--cb-red-glow);}',
      '.dsh-cb-dot-off{background:transparent;border:1px solid var(--cb-border-active);}',
      // ② layout A lanes + P1 collapse + P6 elapsed
      // F13/V6.0.2: horizontal card wall — one nowrap band, never vertical.
      '.dsh-cb-wall{display:flex;gap:8px;overflow-x:auto;padding:4px 0;}',
      '.dsh-cb-wrap{flex:none;display:flex;flex-direction:column;min-width:232px;}',
      // F4: entrance plays once per wall child (first paint or new item).
      '.dsh-cb-enter{animation:rise calc(.3s*var(--cb-motion-scale)) var(--ease) both;}',
      '.dsh-cb-enter-fast{animation:rise calc(.2s*var(--cb-motion-scale)) var(--ease) both;}',
      // P1 collapse at card level: done cards fold to the 44px strip.
      '.dsh-cb-wrap-done{min-width:44px;width:44px;}',
      '.dsh-cb-wrap-folded .dsh-cb-wrap-full{display:none;}',
      '.dsh-cb-strip{display:none;flex-direction:column;align-items:center;gap:10px;min-height:172px;width:100%;flex:1;background:var(--cb-surface);border:1px solid var(--cb-card-line);padding:10px 6px;cursor:pointer;font-family:inherit;transition:background-color .15s,border-color .15s;}',
      '.dsh-cb-wrap-folded .dsh-cb-strip{display:flex;}',
      '.dsh-cb-wrap-folded:hover,.dsh-cb-wrap-open{width:auto;min-width:232px;}',
      '.dsh-cb-wrap-folded:hover .dsh-cb-strip,.dsh-cb-wrap-open .dsh-cb-strip{display:none;}',
      '.dsh-cb-wrap-folded:hover .dsh-cb-wrap-full,.dsh-cb-wrap-open .dsh-cb-wrap-full{display:flex;}',
      '.dsh-cb-rail-failed .dsh-cb-strip{border-left:2px solid var(--cb-red);}',
      '.dsh-cb-rail-stalled .dsh-cb-strip{border-left:2px solid var(--cb-yellow);}',
      '.dsh-cb-strip .dsh-cb-dot{margin-top:2px;}',
      '.dsh-cb-strip-name{writing-mode:vertical-rl;font-size:10px;letter-spacing:2px;color:var(--cb-text-3);flex:1;}',
      '.dsh-cb-strip-time{font-size:9px;color:var(--cb-text-3);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-ph{border:1px dashed var(--cb-border-active);padding:14px 10px;text-align:center;font-size:11px;color:var(--cb-text-3);letter-spacing:1px;align-self:stretch;display:flex;align-items:center;justify-content:center;min-height:172px;}',
      // F2: 24px SVG flow connectors between wall neighbours.
      '.dsh-cb-flow{align-self:center;flex:none;width:24px;height:8px;}',
      '.dsh-cb-flow svg{display:block;width:100%;height:100%;overflow:visible;}',
      '.dsh-cb-flow line{stroke:var(--cb-border-active);stroke-width:1.5;stroke-dasharray:4 4;animation:flow calc(1.2s*var(--cb-motion-scale)) linear infinite;}',
      '.dsh-cb-flow.seg-done line{stroke:var(--cb-green);opacity:.4;}',
      '.dsh-cb-flow.fast line{stroke:var(--cb-accent);opacity:1;animation-duration:calc(.6s*var(--cb-motion-scale));}',
      '.dsh-cb-flow.still line{animation:none;}',
      '.dsh-cb-wall .dsh-cb-card{width:232px;flex:none;}',
      // F6: halo on the current-stage card; hover scale for every card.
      '.dsh-cb-now-card{animation:halo calc(2.4s*var(--cb-motion-scale)) .4s infinite;}',
      '.dsh-cb-now-card:hover{box-shadow:none;}',
      '.dsh-cb-wave{display:inline-flex;gap:2px;align-items:flex-end;height:8px;}',
      '.dsh-cb-wave i{width:3px;height:6px;background:var(--cb-yellow);animation:wave calc(1s*var(--cb-motion-scale)) infinite;}',
      '.dsh-cb-wave i:nth-child(2){animation-delay:.15s;}',
      '.dsh-cb-wave i:nth-child(3){animation-delay:.3s;}',
      '.dsh-cb-flash{animation:flash calc(.6s*var(--cb-motion-scale)) var(--ease);}',
      '.dsh-cb-card-failed .dsh-cb-flash,.dsh-cb-card-stalled .dsh-cb-flash{--cb-flash-color:var(--cb-text);--cb-flash-bg:var(--cb-surface-hover);}',
      // ③ agent cards + P10 slimming + P3 sparkline
      '.dsh-cb-card{--cb-card-top:var(--cb-surface-active);--cb-card-body:var(--cb-surface);display:flex;flex-direction:column;height:248px;min-width:0;padding:0;background:var(--cb-card-body);border:1px solid var(--cb-card-line);overflow:hidden;cursor:pointer;transition:background-color .15s,border-color .15s,box-shadow .15s;}',
      '.dsh-cb-card-top{display:flex;align-items:center;gap:8px;height:38px;flex:none;min-width:0;padding:0 14px;background:var(--cb-card-top);border-bottom:1px solid var(--cb-border);}',
      '.dsh-cb-card-details{display:flex;flex-direction:column;justify-content:space-between;flex:1;min-height:0;gap:8px;min-width:0;padding:12px 14px;background:var(--cb-card-body);}',
      // F6: hover scales every card + static glow (the current card\'s glow is owned by halo).
      '.dsh-cb-card:hover{border-color:var(--cb-card-line-hover);box-shadow:0 0 8px var(--cb-accent-dim);}'
      + '.dsh-cb-now-card:hover{box-shadow:none;}',
      // Bold state tints: each health state has its own card surface.
      '.dsh-cb-light .dsh-cb-card-live{--cb-card-top:#e6f7ec;--cb-card-body:#f7fcf9;border-color:#cde5d6;}',
      '.dsh-cb-dark .dsh-cb-card-live{--cb-card-top:rgba(74,222,128,.13);--cb-card-body:rgba(74,222,128,.04);border-color:rgba(74,222,128,.18);}',
      '.dsh-cb-light .dsh-cb-now-card{--cb-card-top:#ffefbd;--cb-card-body:#fffdf4;border-color:var(--cb-accent);}',
      '.dsh-cb-dark .dsh-cb-now-card{--cb-card-top:rgba(245,197,24,.18);--cb-card-body:rgba(245,197,24,.05);border-color:var(--cb-accent);}',
      '.dsh-cb-light .dsh-cb-card-stalled{--cb-card-top:#ffe9ad;--cb-card-body:#fff8e5;border:1px solid #e9cf7a;border-left:3px solid var(--cb-yellow);}',
      '.dsh-cb-dark .dsh-cb-card-stalled{--cb-card-top:rgba(245,197,24,.18);--cb-card-body:rgba(245,197,24,.07);border:1px solid rgba(245,197,24,.30);border-left:3px solid var(--cb-yellow);}',
      '.dsh-cb-light .dsh-cb-card-failed{--cb-card-top:#ffd6d6;--cb-card-body:#fff3f3;border:1px solid #e6a9a9;border-left:3px solid var(--cb-red);}',
      '.dsh-cb-dark .dsh-cb-card-failed{--cb-card-top:rgba(248,113,113,.20);--cb-card-body:rgba(248,113,113,.07);border:1px solid rgba(248,113,113,.32);border-left:3px solid var(--cb-red);}',
      '.dsh-cb-card-off{opacity:.55;cursor:pointer;--cb-card-top:var(--cb-bg-feed);--cb-card-body:var(--cb-surface);border-style:dashed;}',
      '.dsh-cb-now-card:hover{box-shadow:none;}',
      '.dsh-cb-card.dsh-cb-card-hl-failed{border-color:var(--cb-red);}',
      '.dsh-cb-card.dsh-cb-card-hl-stalled{border-color:var(--cb-yellow);}',
      '.dsh-cb-card-head{display:flex;align-items:center;gap:8px;min-width:0;}',
      '.dsh-cb-card-open{flex:none;font-size:14px;color:var(--cb-accent-text);margin-left:2px;line-height:1;}',
      '.dsh-cb-card:hover .dsh-cb-card-open{color:var(--cb-accent);}',
      '.dsh-cb-name{font-size:13px;font-weight:700;color:var(--cb-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}',
      '.dsh-cb-health{margin-left:auto;flex:none;font-size:10.5px;font-weight:600;max-width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dsh-cb-health-normal{color:var(--cb-green);}',
      '.dsh-cb-health-stalled{color:var(--cb-yellow);}',
      '.dsh-cb-health-failed{color:var(--cb-red);}',
      '.dsh-cb-health-off{color:var(--cb-text-3);}',
      '.dsh-cb-light .dsh-cb-health-normal{color:var(--cb-text-2);font-weight:700;}',
      '.dsh-cb-hero{display:flex;flex-direction:column;gap:2px;}',
      '.dsh-cb-hero-label{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--cb-text-3);}',
      '.dsh-cb-hero-value{display:flex;align-items:baseline;justify-content:space-between;gap:8px;}',
      '.dsh-cb-hero-num{font-size:22px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums;color:var(--cb-text);}',
      '.dsh-cb-hero-num.dsh-cb-meter-warn{color:var(--cb-yellow);}',
      '.dsh-cb-hero-num.dsh-cb-meter-danger{color:var(--cb-red);}',
      '.dsh-cb-hero-aux{font-size:12px;color:var(--cb-text-2);font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap;}',
      '.dsh-cb-spark{display:inline-flex;align-items:center;gap:6px;color:var(--cb-green);flex:none;}',
      '.dsh-cb-spark.dsh-cb-meter-warn{color:var(--cb-yellow);}',
      '.dsh-cb-spark.dsh-cb-meter-danger{color:var(--cb-red);}',
      '.dsh-cb-spark-none{color:var(--cb-text-3);}',
      '.dsh-cb-spark-base{stroke:var(--cb-border-active);stroke-dasharray:3 3;}',
      '.dsh-cb-spark-hint{font-size:9px;color:var(--cb-text-3);}',
      '.dsh-cb-slots{display:flex;gap:3px;height:7px;background:none;overflow:visible;}',
      '.dsh-cb-slots i{flex:1;min-width:0;background:var(--cb-border);}',
      '.dsh-cb-slots i.on{background:var(--cb-green);}',
      '.dsh-cb-slots.dsh-cb-meter-warn i.on{background:var(--cb-yellow);}',
      '.dsh-cb-slots.dsh-cb-meter-danger i.on{background:var(--cb-red);}',
      // segment 3: meta block (main row + P7 task row) under one hairline
      '.dsh-cb-meta{display:flex;flex-direction:column;gap:6px;min-width:0;padding-top:10px;border-top:1px solid var(--cb-border);}',
      '.dsh-cb-meta-main{display:flex;align-items:center;gap:16px;min-width:0;}',
      '.dsh-cb-m{display:flex;align-items:baseline;gap:6px;min-width:0;}',
      '.dsh-cb-meta-k{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--cb-text-3);flex:none;}',
      '.dsh-cb-meta-v{font-size:12px;color:var(--cb-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;font-variant-numeric:tabular-nums;}',
      '.dsh-cb-meta-v-run{color:var(--cb-accent-text);}',
      '.dsh-cb-meta-dim{color:var(--cb-text-3);}',
      '.dsh-cb-meta-task{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;}',
      '.dsh-cb-task-chip{font-size:12px;color:var(--cb-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;cursor:pointer;transition:background-color .15s;}',
      '.dsh-cb-task-chip:hover{background:var(--cb-surface-hover);}',
      '.dsh-cb-badge{margin-left:auto;flex:none;font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--cb-text-2);border:1px solid var(--cb-border);padding:1px 6px;}',
      // ④ task board
      '.dsh-cb-tree{display:flex;flex-direction:column;gap:8px;min-width:0;}',
      '.dsh-cb-tree-title{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;min-width:0;}',
      '.dsh-cb-tree-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}',
      '.dsh-cb-tree-progress{flex:none;font-size:10px;font-weight:600;color:var(--cb-accent-text);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-tree-track{flex:1;min-width:24px;max-width:140px;height:3px;background:var(--cb-card-line);overflow:hidden;}',
      '.dsh-cb-tree-fill{height:100%;background:var(--cb-accent);}',
      '.dsh-cb-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;}',
      '.dsh-cb-col{display:flex;flex-direction:column;gap:8px;min-width:0;}',
      '.dsh-cb-col-title{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--cb-text-3);font-variant-numeric:tabular-nums;padding-bottom:2px;}',
      '.dsh-cb-task{padding:8px 10px;background:var(--cb-surface);border:1px solid var(--cb-card-line);min-width:0;transition:background-color .15s,border-color .15s;}',
      '.dsh-cb-task:hover{background:var(--cb-surface-hover);border-color:var(--cb-card-line-hover);}',
      '.dsh-cb-task-blocked{border-left:2px solid var(--cb-red);}',
      '.dsh-cb-task-muted{opacity:.6;}',
      '.dsh-cb-task.dsh-cb-task-hl{border-color:var(--cb-accent);}',
      '.dsh-cb-task-title{font-size:12px;line-height:1.4;color:var(--cb-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal;word-break:break-word;}',
      '.dsh-cb-task-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;min-width:0;}',
      '.dsh-cb-task-badges{display:flex;gap:4px;flex-wrap:wrap;min-width:0;}',
      '.dsh-cb-tbadge{font-size:9px;letter-spacing:1px;text-transform:uppercase;color:var(--cb-text-2);border:1px solid var(--cb-border);padding:0 6px;}',
      '.dsh-cb-tbadge-blocked{color:var(--cb-red);border-color:var(--cb-red);font-weight:700;}',
      '.dsh-cb-task-done{font-size:10px;color:var(--cb-text-2);font-variant-numeric:tabular-nums;flex:none;}',
      // ⑤ log terminal
      '.dsh-cb-log{background:var(--cb-bg-feed);border:1px solid var(--cb-card-line);padding:8px 12px;display:flex;flex-direction:column;}',
      '.dsh-cb-log-search{margin-left:auto;flex:none;font-family:inherit;font-size:11px;line-height:1.4;min-height:26px;padding:3px 8px;max-width:180px;background:var(--cb-surface);color:var(--cb-text);border:1px solid var(--cb-card-line);}',
      '.dsh-cb-log-search::placeholder{color:var(--cb-text-3);}',
      '.dsh-cb-log-clear{flex:none;font-family:inherit;font-size:13px;line-height:1;min-height:26px;padding:3px 8px;background:var(--cb-surface);color:var(--cb-text-2);border:1px solid var(--cb-card-line);cursor:pointer;}',
      '.dsh-cb-log-clear:hover{background:var(--cb-surface-hover);border-color:var(--cb-card-line-hover);}',
      '.dsh-cb-log-clear:active,.dsh-cb-log-search:active{transform:scale(.97);}',
      '.dsh-cb-log-row{display:flex;gap:12px;align-items:baseline;min-width:0;padding:6px 4px;border-bottom:1px solid var(--cb-border);font-size:12px;transition:background-color .15s;}',
      '.dsh-cb-log-row:hover{background:var(--cb-surface);}',
      '.dsh-cb-log-row:last-child{border-bottom:none;}',
      '.dsh-cb-log-time{flex:none;color:var(--cb-text-3);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-log-role{flex:none;color:var(--cb-text-2);font-weight:700;}',
      '.dsh-cb-log-gt{flex:none;color:var(--cb-text-3);}',
      '.dsh-cb-log-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--cb-text);}',
      // ⑥ empty state
      '.dsh-cb-empty{font-size:12px;color:var(--cb-text-3);}',
      '.dsh-cb-empty-box{border:1px dashed var(--cb-border);padding:56px 24px;text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center;}',
      '.dsh-cb-empty-title{font-size:13px;color:var(--cb-text-2);letter-spacing:1px;}',
      '.dsh-cb-empty-sub{font-size:12px;color:var(--cb-text-3);max-width:460px;}',
      '.dsh-cb-empty-hint{margin-top:12px;font-size:11px;color:var(--cb-text-3);}',
      '.dsh-cb-empty-hint::before{content:\'$ \';color:var(--cb-text-3);}',
      // P2 drawer: fixed overlay + right panel, instant, no scroll lock
      '.dsh-cb-drawer-overlay{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:50;display:flex;justify-content:flex-end;}',
      '.dsh-cb-light .dsh-cb-drawer-overlay{background:rgba(28,28,26,.35);}',
      '.dsh-cb-drawer{width:400px;max-width:100vw;height:100%;background:var(--cb-bg-feed);border-left:1px solid var(--cb-border);overflow-y:auto;display:flex;flex-direction:column;gap:16px;padding:16px;box-sizing:border-box;}',
      '.dsh-cb-dw-head{display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--cb-border);padding-bottom:10px;flex:none;}',
      '.dsh-cb-dw-kicker{font-size:9px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:var(--cb-accent-text);flex:none;}',
      '.dsh-cb-dw-name{font-size:14px;font-weight:700;color:var(--cb-text);}',
      '.dsh-cb-dw-badge{flex:none;font-size:9px;letter-spacing:1px;color:var(--cb-accent-text);border:1px solid var(--cb-accent);padding:1px 6px;}',
      '.dsh-cb-dw-close{margin-left:auto;flex:none;font-family:inherit;font-size:14px;line-height:1;color:var(--cb-text-2);background:none;border:none;cursor:pointer;padding:2px 6px;}',
      '.dsh-cb-dw-close:hover{color:var(--cb-text);}',
      '.dsh-cb-dw-sec{display:flex;flex-direction:column;gap:6px;min-width:0;}',
      '.dsh-cb-dw-k{font-size:9px;font-weight:600;text-transform:uppercase;letter-spacing:1px;color:var(--cb-text-3);}',
      '.dsh-cb-dw-k2{font-size:12px;color:var(--cb-text-3);flex:none;}',
      '.dsh-cb-dw-v{font-size:12px;color:var(--cb-text);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.dsh-cb-dw-note{font-size:9px;color:var(--cb-text-3);}',
      '.dsh-cb-dw-row{display:flex;gap:10px;min-width:0;font-size:12px;border-bottom:1px solid var(--cb-border);padding:4px 0;}',
      '.dsh-cb-dw-time{flex:none;color:var(--cb-text-3);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-dw-gt{flex:none;color:var(--cb-text-3);}',
      '.dsh-cb-dw-text{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--cb-text);}',
      '.dsh-cb-dw-placeholder{font-size:12px;color:var(--cb-text-3);}',
      '.dsh-cb-dw-hero{display:flex;align-items:baseline;gap:8px;}',
      // responsive (§8.1 + P2 drawer widths)
      '@media (max-width:1024px){.dsh-cb-drawer{width:360px;}}',
      '@media (max-width:640px){',
      '.dsh-cb-drawer{width:100vw;}',
      // V6.0.2: the wall NEVER turns vertical — only widths/type shrink.
      '.dsh-cb-wrap{min-width:200px;}',
      '.dsh-cb-wall .dsh-cb-card{width:200px;height:232px;}',
      '.dsh-cb-wrap-done{min-width:40px;width:40px;}',
      '.dsh-cb-wrap-open{width:auto;min-width:200px;}',
      '.dsh-cb-cols{grid-template-columns:1fr;gap:24px;}',
      '.dsh-cb-hero-num{font-size:18px;}',
      '.dsh-cb-header{padding:10px 12px;}',
      '.dsh-cb-title{font-size:13px;}',
      '.dsh-cb-body{padding:12px;gap:24px;}}',
      // V7: launcher / stage duration / dependency graph / profile / compare
      '.dsh-cb-launch-btn{flex:none;font-family:inherit;font-size:11px;letter-spacing:.5px;padding:3px 10px;color:var(--cb-accent-text);background:var(--cb-bg);border:1px solid var(--cb-accent);cursor:pointer;transition:background-color .15s;}',
      '.dsh-cb-launch-btn:hover{background:var(--cb-accent-subtle);}',
      '.dsh-cb-alert-count{flex:none;font-size:11px;font-weight:700;color:var(--cb-red);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-modal-overlay{position:fixed;inset:0;z-index:60;background:var(--cb-overlay);display:flex;align-items:center;justify-content:center;}',
      '.dsh-cb-modal{width:480px;max-width:92vw;background:var(--cb-surface);border:1px solid var(--cb-card-line);padding:16px;display:flex;flex-direction:column;gap:12px;}',
      '.dsh-cb-modal-head{display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--cb-border);padding-bottom:10px;}',
      '.dsh-cb-modal-title{font-size:14px;font-weight:700;}',
      '.dsh-cb-modal-sub{font-size:11px;color:var(--cb-text-2);line-height:1.6;}',
      '.dsh-cb-modal-textarea{width:100%;resize:vertical;font-family:inherit;font-size:12px;line-height:1.6;padding:10px;background:var(--cb-bg);color:var(--cb-text);border:1px solid var(--cb-card-line);}',
      '.dsh-cb-modal-fail{font-size:11px;color:var(--cb-red);}',
      '.dsh-cb-modal-actions{display:flex;gap:8px;justify-content:flex-end;}',
      '.dsh-cb-modal-primary{font-family:inherit;font-size:11px;padding:6px 14px;color:var(--cb-accent-text);background:var(--cb-bg);border:1px solid var(--cb-accent);cursor:pointer;transition:background-color .15s;}',
      '.dsh-cb-modal-primary:hover:not(:disabled){background:var(--cb-accent-subtle);}',
      '.dsh-cb-modal-primary:disabled{opacity:.45;cursor:default;}',
      '.dsh-cb-modal-secondary{font-family:inherit;font-size:11px;padding:6px 12px;color:var(--cb-text-2);background:var(--cb-bg);border:1px solid var(--cb-card-line);cursor:pointer;transition:background-color .15s;}',
      '.dsh-cb-modal-secondary:hover{background:var(--cb-surface-hover);}',
      '.dsh-cb-modal-note{font-size:9px;color:var(--cb-text-3);letter-spacing:1px;text-transform:uppercase;}',
      '.dsh-cb-duration{border-top:1px solid var(--cb-border);padding-top:10px;display:flex;flex-direction:column;gap:8px;}',
      '.dsh-cb-duration-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}',
      '.dsh-cb-duration-toggle{font-family:inherit;font-size:10px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:var(--cb-text-2);background:none;border:none;padding:0;cursor:pointer;}',
      '.dsh-cb-duration-total{font-size:10px;color:var(--cb-text-3);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-duration-rows{display:flex;flex-direction:column;gap:4px;}',
      '.dsh-cb-duration-row{display:flex;align-items:center;gap:8px;min-width:0;font-size:11px;}',
      '.dsh-cb-duration-name{width:48px;flex:none;color:var(--cb-text-2);}',
      '.dsh-cb-duration-track{flex:1;min-width:40px;height:6px;background:var(--cb-bg-feed);}',
      '.dsh-cb-duration-bar{height:100%;background:var(--cb-green);opacity:.55;}',
      '.dsh-cb-duration-bottleneck{background:var(--cb-accent);opacity:1;}',
      '.dsh-cb-duration-ms{width:56px;flex:none;text-align:right;color:var(--cb-text-2);font-variant-numeric:tabular-nums;}',
      '.dsh-cb-duration-badge,.dsh-cb-duration-run{flex:none;font-size:9px;padding:0 4px;border:1px solid var(--cb-accent);color:var(--cb-accent-text);}',
      '.dsh-cb-duration-run{border-color:var(--cb-card-line);color:var(--cb-text-3);}',
      '.dsh-cb-replay-compare{margin-left:auto;flex:none;}',
      '.dsh-cb-view-switch{display:flex;gap:2px;margin-left:auto;}',
      '.dsh-cb-cols-focus{grid-template-columns:minmax(0,1fr);}',
      '.dsh-cb-hidden-note{font-size:10px;color:var(--cb-text-3);letter-spacing:.5px;}',
      '.dsh-cb-view-switch button{font-family:inherit;font-size:10px;padding:1px 6px;color:var(--cb-text-3);background:none;border:1px solid transparent;cursor:pointer;}',
      '.dsh-cb-view-switch button.on{color:var(--cb-accent-text);border-color:var(--cb-accent);}',
      '.dsh-cb-depgraph{overflow-x:auto;border:1px solid var(--cb-card-line);padding:8px;background:var(--cb-bg-feed);}',
      '.dsh-cb-dep-svg{display:block;}',
      '.dsh-cb-dep-node{cursor:pointer;}',
      '.dsh-cb-dep-cycle{font-size:11px;color:var(--cb-red);margin-bottom:6px;}',
      '.dsh-cb-profile-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}',
      '.dsh-cb-profile-item{background:var(--cb-bg);border:1px solid var(--cb-card-line);padding:6px 8px;}',
      '.dsh-cb-profile-v{font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;}',
      '.dsh-cb-compare-body{display:flex;flex-direction:column;gap:6px;font-size:12px;}',
      '.dsh-cb-compare-row{display:flex;gap:8px;border-bottom:1px solid var(--cb-border);padding:4px 0;font-variant-numeric:tabular-nums;}',
      // UI polish (V7.1): flex rail, task status dot, pipeline row
      '.dsh-cb-pipe-row{display:flex;align-items:flex-start;gap:12px;min-width:0;}',
      '.dsh-cb-pipe-row .dsh-cb-wall{flex:1;min-width:0;}',
      '.dsh-cb-flexrail{flex:none;display:flex;align-items:flex-start;gap:8px;}',
      '.dsh-cb-flex-tab{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 6px;font-family:inherit;font-size:10px;letter-spacing:1px;color:var(--cb-text-2);background:var(--cb-surface);border:1px solid var(--cb-border);cursor:pointer;transition:background-color .15s,border-color .15s;}',
      '.dsh-cb-flex-tab:hover{background:var(--cb-surface-hover);border-color:var(--cb-border-active);}',
      '.dsh-cb-flex-tab[aria-expanded="true"]{color:var(--cb-accent-text);border-color:var(--cb-accent);}',
      '.dsh-cb-flex-tab-dot{width:6px;height:6px;border-radius:50%;background:var(--cb-text-3);}',
      '.dsh-cb-flex-tab-label{writing-mode:vertical-rl;letter-spacing:2px;}',
      '.dsh-cb-flex-tab-count{font-size:10px;font-variant-numeric:tabular-nums;}',
      '.dsh-cb-flex-tab-chev{font-size:10px;color:var(--cb-text-3);}',
      '.dsh-cb-flex-panel{display:none;flex-direction:column;gap:8px;width:264px;max-height:460px;overflow:auto;padding:8px;background:var(--cb-bg-feed);border:1px solid var(--cb-border);}',
      '.dsh-cb-flexrail.open .dsh-cb-flex-panel{display:flex;}',
      '.dsh-cb-flex-panel .dsh-cb-card{width:232px;flex:none;}',
      '.dsh-cb-task-head{display:flex;align-items:flex-start;gap:6px;min-width:0;}',
      '.dsh-cb-tdot{width:6px;height:6px;border-radius:50%;flex:none;margin-top:5px;background:var(--cb-border-active);}',
      '.dsh-cb-tdot-active{background:var(--cb-accent);}',
      '.dsh-cb-tdot-blocked{background:var(--cb-red);}',
      '.dsh-cb-tdot-done{background:var(--cb-green);}',
      '.dsh-cb-tdot-paused,.dsh-cb-tdot-retired{background:var(--cb-text-3);}',
      // V7/F7: stream-new hint (§3.2 recipe, 6 rules, 0 new keyframes)
      '.dsh-cb-stream-new{position:fixed;left:16px;right:16px;bottom:16px;z-index:40;display:flex;justify-content:center;pointer-events:none;}',
      '.dsh-cb-stream-new-btn{pointer-events:auto;font-family:inherit;font-size:12px;line-height:1.4;min-height:32px;padding:8px 16px;white-space:nowrap;font-variant-numeric:tabular-nums;cursor:pointer;color:var(--cb-accent-text);background:var(--cb-surface);border:1px solid var(--cb-border);border-left:2px solid var(--cb-accent);max-width:100%;overflow:hidden;text-overflow:ellipsis;transition:background-color .15s,border-color .15s;}',
      '.dsh-cb-light .dsh-cb-stream-new-btn{border-color:var(--cb-card-line);border-left-color:var(--cb-accent);}',
      '.dsh-cb-stream-new-btn:hover{background:var(--cb-surface-hover);border-color:var(--cb-border-active);border-left-color:var(--cb-accent);}',
      '.dsh-cb-light .dsh-cb-stream-new-btn:hover{border-color:var(--cb-card-line-hover);border-left-color:var(--cb-accent);}',
      '@media (max-width:640px){.dsh-cb-stream-new{left:12px;right:12px;bottom:12px;}.dsh-cb-stream-new-btn{min-height:36px;padding:8px 12px;}}',
      '.dsh-cb-root{--ease-out:cubic-bezier(.23,1,.32,1);background-color:var(--cb-bg);background-image:radial-gradient(circle at 88% -8%,var(--cb-accent-dim),transparent 38%),linear-gradient(var(--cb-grid) 1px,transparent 1px),linear-gradient(90deg,var(--cb-grid) 1px,transparent 1px);background-size:100% 100%,32px 32px,32px 32px;}',
      '.dsh-cb-header{background:linear-gradient(90deg,var(--cb-surface-active),var(--cb-surface) 42%);border:1px solid var(--cb-border-active);border-top:3px solid var(--cb-accent);box-shadow:0 0 0 1px var(--cb-accent-subtle),0 12px 30px var(--cb-accent-subtle);}',
      '.dsh-cb-sys{font-size:9px;font-weight:700;letter-spacing:1.5px;color:var(--cb-accent-text);border:1px solid var(--cb-accent);background:var(--cb-surface-active);padding:2px 7px;flex:none;}',
      '.dsh-cb-bottleneck{font-size:10px;font-weight:600;letter-spacing:.6px;color:var(--cb-accent-text);border:1px solid var(--cb-card-line);background:var(--cb-surface-active);padding:2px 7px;flex:none;font-variant-numeric:tabular-nums;}',
      '.dsh-cb-furnace{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:8px 12px;background:var(--cb-surface);border:1px solid var(--cb-card-line);border-left:3px solid var(--cb-accent);font-size:12px;min-width:0;}',
      '.dsh-cb-furnace-idle{border-left-color:var(--cb-text-3);color:var(--cb-text-3);}',
      '.dsh-cb-furnace-tip{color:var(--cb-text-2);}',
      '.dsh-cb-furnace-seg{display:inline-flex;align-items:center;gap:6px;min-width:0;}',
      '.dsh-cb-furnace-k{font-size:9px;font-weight:700;letter-spacing:.8px;color:var(--cb-text-3);flex:none;}',
      '.dsh-cb-furnace-v{font-weight:600;color:var(--cb-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:320px;}',
      '.dsh-cb-furnace-alert .dsh-cb-furnace-k,.dsh-cb-furnace-alert .dsh-cb-furnace-v{color:var(--cb-red);}',
      '.dsh-cb-empty-section{padding:8px 12px;font-size:11px;color:var(--cb-text-3);border:1px dashed var(--cb-card-line);background:var(--cb-surface);}',
      '.dsh-cb-section{position:relative;box-shadow:0 8px 24px var(--cb-accent-subtle);transition:border-color 140ms var(--ease-out);}',
      '.dsh-cb-section::before,.dsh-cb-section::after{content:" ";position:absolute;width:10px;height:10px;border-color:var(--cb-accent);border-style:solid;pointer-events:none;}',
      '.dsh-cb-section::before{top:-1px;left:-1px;border-width:2px 0 0 2px;}.dsh-cb-section::after{bottom:-1px;right:-1px;border-width:0 2px 2px 0;}',
      '.dsh-cb-card{height:276px;transition:border-color 140ms var(--ease-out),box-shadow 140ms var(--ease-out),transform 120ms var(--ease-out);}',
      '.dsh-cb-wall .dsh-cb-card{width:248px;flex:none;}.dsh-cb-flex-panel .dsh-cb-card{width:248px;flex:none;height:276px;}',
      '.dsh-cb-card-top{height:40px;background:var(--cb-surface-active);}',
      '.dsh-cb-card-failed .dsh-cb-card-top{background:var(--cb-red-glow);}.dsh-cb-card-stalled .dsh-cb-card-top{background:var(--cb-yellow-glow);}.dsh-cb-card-live .dsh-cb-card-top{background:var(--cb-green-glow);}.dsh-cb-now-card .dsh-cb-card-top{background:var(--cb-surface-active);}',
      '.dsh-cb-card:hover{border-color:var(--cb-accent);box-shadow:0 6px 20px var(--cb-accent-dim);}.dsh-cb-card:active{transform:scale(.995);}',
      '.dsh-cb-activity{height:34px;flex:none;display:flex;align-items:center;gap:7px;padding:0 13px;font-size:10.5px;font-weight:700;background:var(--cb-bg-feed);border-bottom:1px solid var(--cb-border);color:var(--cb-text-2);white-space:nowrap;overflow:hidden;min-width:0;}',
      '.dsh-cb-activity i{width:6px;height:6px;border-radius:50%;flex:none;background:currentColor;}',
      '.dsh-cb-activity-k{flex:none;font-size:9px;letter-spacing:1px;text-transform:uppercase;opacity:.85;}.dsh-cb-activity-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}',
      '.dsh-cb-activity-run{color:var(--cb-accent-text);background:linear-gradient(90deg,var(--cb-accent-subtle),var(--cb-bg-feed));border-bottom-color:var(--cb-accent);}',
      '.dsh-cb-activity-stalled{color:var(--cb-yellow);background:var(--cb-yellow-glow);}.dsh-cb-activity-ended{color:var(--cb-red);background:var(--cb-red-glow);}.dsh-cb-activity-idle{color:var(--cb-text-3);}',
      '.dsh-cb-launch-btn{flex:none;height:28px;display:inline-flex;align-items:center;padding:0 12px;font-family:inherit;font-size:11px;letter-spacing:.5px;font-weight:700;color:#fff;border:1px solid var(--cb-accent);background:linear-gradient(180deg,var(--cb-accent),var(--cb-accent-text));box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 4px 14px var(--cb-accent-dim);cursor:pointer;transition:background-color 140ms var(--ease-out),box-shadow 140ms var(--ease-out),transform 120ms var(--ease-out);}',
      '.dsh-cb-launch-btn:active,.dsh-cb-motion-btn:active,.dsh-cb-dim-btn:active,.dsh-cb-duration-toggle:active,.dsh-cb-view-switch button:active,.dsh-cb-flex-tab:active{transform:scale(.97);}',
      '.dsh-cb-view-switch button:hover{background:var(--cb-surface-active);color:var(--cb-text);}.dsh-cb-view-switch button.on{color:var(--cb-accent-text);border-color:var(--cb-accent);box-shadow:inset 0 -2px 0 var(--cb-accent);}',
      '.dsh-cb-root button:focus-visible,.dsh-cb-root [role=button]:focus-visible,.dsh-cb-root textarea:focus-visible{outline:2px solid var(--cb-accent);outline-offset:2px;}',
    ].join('')

    function KanbanRoot(props) {
      return h(KanbanView, Object.assign({}, props, { sessions: SESSIONS, t: T }))
    }

    // ---- registration ----

    let SESSIONS = null
    let T = (key) => key

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        // Remove diagnostic element left by the blank-view investigation.
        try { var _diag = document.getElementById('kb-diag'); if (_diag) _diag.remove() } catch {}
        const disposeZh = ctx.locale.register(NS, 'zh', DICT_ZH)
        const disposeEn = ctx.locale.register(NS, 'en', DICT_EN)
        T = ctx.locale.bind(NS)
        // The sessions service is optional: without it the view stays
        // unregistered instead of crashing the slot.
        let disposeSessions = null
        let disposeSlot = null
        disposeSessions = ctx.inject(['sessions'], (scope) => {
          SESSIONS = scope.sessions ?? ctx.get("sessions")
          // V7/F1: safe optional probe of the composer inputActions service.
          try { INPUT_ACTIONS = scope.inputActions ?? ctx.get('inputActions') ?? null } catch { INPUT_ACTIONS = null }
          // Session-bound tab beside Chat and Trajectory (conversation.view).
          disposeSlot = ctx.slots.inject('conversation.view', () => ctx.slots.register({
            name: 'conversation.view',
            id: VIEW_ID,
            order: 21,
            label: () => T('title'),
          }, KanbanRoot))
        })
        // S1/S2 command channel: the mounted Remote carrier (subagents,
        // workspaceFiles). Optional: older hosts keep every button disabled.
        let disposeRemote = null
        disposeRemote = ctx.inject(['remote'], (scope) => {
          REMOTE = scope.remote ?? null
        })
        // Symmetric teardown: slot injection, sessions injection, dictionaries.
        ctx.effect(() => () => {
          if (typeof disposeSlot === 'function') disposeSlot()
          if (typeof disposeSessions === 'function') disposeSessions()
          if (typeof disposeRemote === 'function') disposeRemote()
          disposeZh()
          disposeEn()
        }, 'kanbanV3: slot + sessions + remote + locale dictionaries')
      },
    }
  },
})
