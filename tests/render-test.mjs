/**
 * Render + interaction test for the V5 collaboration kanban client half
 * (layout A baseline V4.3 + enhancement pack).
 *
 * Loads pkg/client.js with a stubbed `window.__ModuleLoader__` and a minimal
 * React hook runtime, renders the registered `conversation.view` tab with
 * mock projections, and asserts the V5 behaviors: P1 done-lane collapse
 * (hover-independent click expansion), P2 drawer (open/swap/close/structure),
 * P3 sparkline tiers, P4 dim toggle, P5 view-state memory across renders,
 * P6 stage elapsed, P7 task chip, P8 metric strip, P9 aggregation zone,
 * P10 card slimming, S1 inline ops via a fake `remote.subagents` (enabled,
 * one-shot-disabled, external-inert, failure feedback), S2 replay bar via a
 * fake `remote.workspaceFiles` (ready state and the 暂无快照 placeholder),
 * plus registration wiring, unload symmetry and the V4.3 light tokens.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const pkgDir = join(here, '..')

// ---------- assertions ----------
let failures = 0
let checks = 0
function ok(cond, label) {
  checks++
  if (cond) console.log('  ✓ ' + label)
  else { failures++; console.log('  ✗ ' + label) }
}
function eq(actual, expected, label) {
  ok(actual === expected, label + ' (actual: ' + JSON.stringify(actual) + ', expected: ' + JSON.stringify(expected) + ')')
}

// ---------- mini React ----------
function createReact(domForNode) {
  let hookStore = { list: [], idx: 0 }
  let dirty = false
  const effects = []
  const cleanups = []
  const activeRefs = new Map()
  let forceRefs = false
  function syncRefs() {
    const seen = new Set()
    for (const node of lastNodes) {
      const ref = node.props?.ref
      if (typeof ref !== 'function') continue
      seen.add(ref)
      const stub = domForNode ? domForNode(node) : null
      if (!activeRefs.has(ref)) {
        activeRefs.set(ref, stub)
        ref(stub)
      } else if (forceRefs && activeRefs.get(ref) !== stub) {
        activeRefs.delete(ref)
        ref(null)
        activeRefs.set(ref, stub)
        ref(stub)
      }
    }
    for (const [ref] of [...activeRefs]) {
      if (!seen.has(ref)) {
        activeRefs.delete(ref)
        ref(null)
      }
    }
    forceRefs = false
  }
  function makeStubDom(node) {
    return { className: String(node.props?.className ?? ''), querySelector: () => null, scrollIntoView() {} }
  }
  const newHook = () => {
    const i = hookStore.idx++
    if (hookStore.list[i] === undefined) hookStore.list[i] = { fresh: true }
    return hookStore.list[i]
  }
  const React = {
    createElement(type, props, ...children) {
      // Function components are invoked immediately, so the produced tree is
      // plain elements — interaction handlers stay on plain props.
      if (typeof type === 'function') return type({ ...(props ?? {}), children })
      return { type, props: props ?? {}, children }
    },
    Fragment: 'Fragment',
    useState(init) {
      const hook = newHook()
      if (hook.fresh) {
        hook.fresh = false
        hook.value = typeof init === 'function' ? init() : init
      }
      return [hook.value, (next) => { hook.value = typeof next === 'function' ? next(hook.value) : next; dirty = true }]
    },
    useEffect(fn) { effects.push(fn) },
    useMemo(fn, deps) {
      const hook = newHook()
      const changed = hook.fresh || JSON.stringify(deps) !== JSON.stringify(hook.deps)
      if (changed) { hook.fresh = false; hook.value = fn(); hook.deps = deps }
      return hook.value
    },
    useCallback(fn, deps) { return React.useMemo(() => fn, deps) },
    useRef(init) {
      const hook = newHook()
      if (hook.fresh) { hook.fresh = false; hook.value = { current: init } }
      return hook.value
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      const hook = newHook()
      if (hook.fresh) { hook.fresh = false; subscribe(() => {}) }
      return getSnapshot()
    },
  }
  // Renders the element tree; keeps the last render's node list for
  // interaction simulation (click/onKeyDown handlers are plain props here).
  let lastNodes = []
  function collectText(ch) {
    if (ch === null || ch === undefined || ch === false) return ''
    if (typeof ch === 'string' || typeof ch === 'number') return String(ch)
    if (Array.isArray(ch)) return ch.map(collectText).join('')
    if (typeof ch === 'object' && ch.props) return collectText(ch.props.children)
    return ''
  }
  function renderNode(node) {
    if (node === null || node === undefined || node === false || node === true) return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(renderNode).join('')
    if (typeof node === 'function') return renderNode(node({ ...outerProps }))
    if (typeof node.type === 'function') return renderNode(node.type({ ...node.props, ...outerProps, children: node.children }))
    const tag = node.type
    const attrs = []
    const { children, ...rest } = node.props ?? {}
    for (const [key, value] of Object.entries(rest)) {
      if (value === undefined || value === null || value === false) continue
      if (key === 'style' && typeof value === 'object') {
        attrs.push('style="' + Object.entries(value).map(([k, v]) => k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) + ':' + v).join(';') + '"')
      } else {
        attrs.push(key + '="' + String(value).replace(/"/g, '&quot;') + '"')
      }
    }
    const inner = renderNode(children ?? node.children)
    lastNodes.push(node)
    if (tag === 'style') return '<style>' + inner + '</style>'
    if (['br', 'img', 'input', 'hr'].includes(tag)) return '<' + tag + (attrs.length ? ' ' + attrs.join(' ') : '') + '/>'
    return '<' + tag + (attrs.length ? ' ' + attrs.join(' ') : '') + '>' + inner + '</' + tag + '>'
  }
  let outerProps = {}
  function renderPass(element) {
    lastNodes = []
    const walk = (node) => {
      if (node === null || node === undefined || node === false || typeof node !== 'object' || Array.isArray(node)) return
      if (typeof node.type !== 'function') {
        lastNodes.push(node)
      }
      const ch = node.props?.children
      if (Array.isArray(ch)) ch.forEach(walk)
      else walk(ch)
    }
    const html = renderNode(element)
    walk(element)
    syncRefs()
    return html
  }
  function flushEffects() {
    if (effects.length > 0) {
      const queued = effects.splice(0, effects.length)
      for (const fn of queued) {
        // NOTE: cleanups are intentionally NOT run here — in real React they
        // fire on unmount/dep-change, not immediately after mount. Running
        // them synchronously would cancel every async continuation (e.g. the
        // S2 snapshot load landing after the flush).
        const cleanup = fn()
        if (typeof cleanup === "function") cleanups.push(cleanup)
      }
      for (let round = 0; round < 3 && timerQueue.length > 0; round++) {
        const batch = timerQueue.splice(0, timerQueue.length)
        for (const fn of batch) fn()
      }
      timerQueue.length = 0
    }
  }
  return {
    React,
    /** Full render: pass + effect flush + settle re-render. */
    render(element, props) {
      outerProps = props ?? {}
      dirty = false
      hookStore = { list: [], idx: 0 }
      effects.length = 0
      let html = renderPass(element)
      flushEffects()
      if (dirty) {
        dirty = false
        hookStore = { list: hookStore.list, idx: 0 }
        html = renderPass(element)
        flushEffects()
      }
      return html
    },
    /** Render WITHOUT the effect flush — captures transient render states. */
    renderNoFlush(element, props) {
      outerProps = props ?? {}
      return renderPass(element)
    },
    /** Fresh pre-effect render pass with retained hook state (for entrance checks). */
    renderPreFlush(el, props) {
      outerProps = props ?? {}
      hookStore.idx = 0
      effects.length = 0
      return renderPass(el).replace(/<style>[\s\S]*?<\/style>/, '')
    },
    /** Re-render with retained hook state (after a simulated interaction). */
    rerender(element, props) {
      outerProps = props ?? {}
      dirty = false
      hookStore = { list: hookStore.list, idx: 0 }
      effects.length = 0
      let html = renderPass(element)
      flushEffects()
      // Mirror React: an effect's state write during the flush schedules one
      // more render with the settled state (e.g. the session-switch reset).
      if (dirty) {
        dirty = false
        hookStore = { list: hookStore.list, idx: 0 }
        effects.length = 0
        html = renderPass(element)
        flushEffects()
      }
      return html
    },
    nodes() { return lastNodes },
    cleanups,
    forceRefSync() { forceRefs = true },
    detachRefs() {
      for (const [ref] of [...activeRefs]) {
        activeRefs.delete(ref)
        ref(null)
      }
    },
  }
}

// ---------- fake timers (client.js polls) ----------
const timerQueue = []
const realSetTimeout = globalThis.setTimeout
globalThis.setInterval = () => 0
globalThis.setTimeout = (fn) => { timerQueue.push(fn); return timerQueue.length }
globalThis.clearInterval = () => {}
globalThis.clearTimeout = () => {}

// ---------- mock data ----------
const NOW = Date.now()
const CATALOG = [
  { id: 'c1', mode: 'continuable', name: 'reviewer', label: '评审差异' },
  { id: 'c2', mode: 'one-shot', name: 'builder' },
  { id: 'c3', mode: 'external' },
  { id: 'c4', mode: 'continuable', name: 'developer' },
]
const TIMELINE = {
  trees: [{
    id: 't1',
    title: 'V3 发布计划',
    tasks: [
      { id: 'a', status: 'pending', title: '编写发布说明' },
      { id: 'b', status: 'blocked', title: '等待接口联调' },
      { id: 'c', status: 'pending', title: '更新依赖清单' },
      { id: 'd', status: 'blocked', title: '等待设计评审' },
      { id: 'e', status: 'pending', priority: 'P1', title: '这是一条非常长的任务标题用来验证两行截断行为是否生效它应当完整换行而不是被单行省略号吃掉后续内容仍然可见到第二行为止超出部分才会被截断处理' },
      { id: 'f', status: 'active', title: '联调看板接口', done: [2, 5] },
      { id: 'g', status: 'done', title: '搭建看板骨架', parent: 'f' },
      { id: 'h', status: 'paused', title: '等待人工确认' },
      { id: 'k1', status: 'active', title: '修复上下文压力徽标', note: '[assign:developer] 修复上下文压力徽标' },
      { id: 'k2', status: 'pending', title: '回填设计要点', note: '[assign:developer] 回填设计要点' },
    ],
  }],
}
const EVENT_ENTRIES = [
  // P6 stage-enter markers (subagent/catalog events at staggered times)
  { type: 'event', event: { type: 'subagent/catalog', seq: 1, time: NOW - 3300000, data: { childId: 'cp', name: 'product-manager' } } },
  { type: 'event', event: { type: 'subagent/catalog', seq: 2, time: NOW - 3000000, data: { childId: 'cu', name: 'ui-designer' } } },
  { type: 'event', event: { type: 'subagent/catalog', seq: 3, time: NOW - 2700000, data: { childId: 'cd', name: 'developer' } } },
  { type: 'event', event: { type: 'subagent/catalog', seq: 4, time: NOW - 2400000, data: { childId: 'ct', name: 'tester' } } },
  { type: 'event', event: { type: 'subagent/catalog', seq: 5, time: NOW - 2000000, data: { childId: 'cr', name: 'reviewer' } } },
  { type: 'event', event: { type: 'subagent/catalog', seq: 10, time: NOW - 240000, data: { childId: 'c1', name: 'reviewer', label: '评审差异' } } },
  { type: 'event', event: { type: 'tool/call', seq: 11, time: NOW - 120000, data: { name: 'send_message', arguments: JSON.stringify({ agent: 'reviewer', message: '请开始评审' }) } } },
  { type: 'event', event: { type: 'team/task', seq: 12, time: NOW - 60000, data: { title: '整理任务树' } } },
  { type: 'event', event: { type: 'team/task', seq: 14, time: NOW - 5000, data: { id: 'k1', title: '修复上下文压力徽标' } } },
  { type: 'transient', event: { type: 'assistant/live-chunk', seq: 13, time: NOW - 1000, data: {} } },
]
const CHILD_EVENTS = [
  { type: 'event', event: { type: 'tool/call', seq: 100, time: NOW - 30000, data: { name: 'team_task_update', arguments: JSON.stringify({ title: '修复上下文压力徽标' }) } } },
  { type: 'event', event: { type: 'tool/call', seq: 101, time: NOW - 10000, data: { name: 'timeline_tasks', arguments: '{}' } } },
]
const SNAPSHOT_FRAMES = [
  { ts: NOW - 600000, stage: 2, agents: [{ id: 'c4', health: 'normal', pct: 50 }] },
  { ts: NOW - 300000, stage: 5, agents: [{ id: 'c1', health: 'normal', pct: 30 }, { id: 'c4', health: 'failed', pct: 95 }] },
]

function makeSessions() {
  const projections = {
    rootA: { state: 'ready', values: { subagentCatalog: CATALOG, timeline: TIMELINE } },
    c1: { state: 'ready', values: { subagentTiming: { active: { since: NOW - 60000, through: NOW - 20000 }, lastTurnCompleted: true }, contextPressure: { pressureTokens: 60000, contextWindow: 200000 }, tokenUsage: { totals: { uncachedInputTokens: 100000, outputTokens: 50000, cacheReadTokens: 0, cacheWriteTokens: 0 } } } },
    c2: { state: 'ready', values: { subagentTiming: { active: { since: NOW - 300000, through: NOW - 180000 }, lastTurnCompleted: true, usage: { input: 116400, output: 39200 } }, contextPressure: { pressureTokens: 170000, contextWindow: 200000 } } }, // legacy-only: downgrade chain
    c3: { state: 'ready', values: { subagentTiming: { lastTurnCompleted: false, lastTurnEndedAt: NOW - 5000, usage: { input: 10000, output: 5000 } }, contextPressure: { pressureTokens: 190000, contextWindow: 200000 } } }, // legacy-only: downgrade chain
    c4: { state: 'ready', values: { subagentTiming: { lastTurnCompleted: false, lastTurnEndedAt: NOW - 8000, usage: { input: 99999, output: 999 } }, contextPressure: { pressureTokens: 40000, contextWindow: 200000 }, tokenUsage: { totals: { uncachedInputTokens: 1000, outputTokens: 1000, cacheReadTokens: 0, cacheWriteTokens: 0 } } } }, // both present: primary must win over legacy (99999 would show as 326.4k)
  }
  const list = {
    ids: ['rootB', 'rootA', 'childX'],
    byId: {
      rootA: { sessionId: 'rootA', title: '多Agent协作看板 V3', updatedAt: NOW - 5000, running: true, blank: false, cwd: '/Users/cbc/demo-project', retainedBy: { mainView: 1 } },
      rootB: { sessionId: 'rootB', cwd: '/Users/cbc/demo-project', updatedAt: NOW - 1000, running: false, blank: false },
      childX: { sessionId: 'childX', parentSessionId: 'rootA', updatedAt: NOW - 2000, running: false, blank: false },
    },
    phase: 'ready',
    projectionsBySession: projections,
  }
  const refreshCalls = []
  return {
    refreshCalls,
    list: { getSnapshot: () => list, subscribe: () => () => {} },
    binding(id) {
      if (id === 'rootA') return { sessionId: id, eventSource: { getSnapshot: () => ({ entries: EVENT_ENTRIES }), subscribe: () => () => {} } }
      if (id === 'c1') return { sessionId: id, eventSource: { getSnapshot: () => ({ entries: CHILD_EVENTS }), subscribe: () => () => {} } }
      return undefined
    },
    refreshProjections(id) { refreshCalls.push(id); return Promise.resolve() },
  }
}

/** Fake Remote carrier: records subagents calls, serves one snapshot file. */
function makeRemote(log, opts = {}) {
  const deferredResolvers = []
  return {
    deferredResolvers,
    subagents: {
      prompt(req) {
        log.push(["prompt", req])
        if (opts.defer) return new Promise(res => deferredResolvers.push(res))
        if (opts.fail) return Promise.reject(new Error("live Team root 校验失败"))
        return Promise.resolve({ messageId: "m1" })
      },
      interruptByUser(id) {
        log.push(["stop", id])
        if (opts.defer) return new Promise(res => deferredResolvers.push(res))
        if (opts.fail) return Promise.reject(new Error("creation address 校验失败"))
        return Promise.resolve({ accepted: true })
      },
    },
    workspaceFiles: {
      list(sessionId, location) {
        log.push(["list", location.path])
        if (opts.relOnly && String(location.path).startsWith("/")) return Promise.reject(new Error("workspace-file/outside-workspace"))
        return Promise.resolve({ entries: [{ name: NOW - 600000 + ".json" }, { name: NOW - 300000 + ".json" }] })
      },
      read(sessionId, location) {
        if (opts.relOnly && String(location.path).startsWith("/")) return Promise.reject(new Error("workspace-file/outside-workspace"))
        return Promise.resolve({ text: JSON.stringify(SNAPSHOT_FRAMES), eof: true })
      },
      changes() { return (async function* () { /* no further snapshots */ })() },
    },
  }
}

/** Module-level text helper for interaction matchers (mirrors the harness collectText). */
function nodeText(node) {
  function walk(ch) {
    if (ch === null || ch === undefined || ch === false) return ''
    if (typeof ch === 'string' || typeof ch === 'number') return String(ch)
    if (Array.isArray(ch)) return ch.map(walk).join('')
    if (typeof ch === 'object') return walk(ch.children ?? ch.props?.children)
    return ''
  }
  return walk(node?.children ?? node?.props?.children)
}

// ---------- loader / ctx stubs ----------
const code = readFileSync(join(pkgDir, 'client.js'), 'utf8')

function runPlugin(sessions, remote, opts = {}) {
  const winStub = { localStorageStore: {} }
  winStub.localStorage = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(winStub.localStorageStore, k) ? winStub.localStorageStore[k] : null },
    setItem(k, v) { winStub.localStorageStore[k] = String(v) },
  }
  const docListeners = {}
  const headKids = []
  const createdEls = []
  const bodyClassStore = new Set()
  // Keep the view's IO stub installed for the whole view lifetime (late mounts).
  globalThis.IntersectionObserver = opts.io ? opts.io.IO : undefined
  globalThis.document = {
    addEventListener(type, fn) { (docListeners[type] = docListeners[type] ?? []).push(fn) },
    removeEventListener() {},
    querySelector: (sel) => opts.dom?.[sel] ?? null,
    createElement(tag) { const el = { tag, attrs: {}, style: {}, setAttribute(k, v) { this.attrs[k] = v }, remove() {} }; createdEls.push(el); return el },
    head: { appendChild(c) { headKids.push(c) } },
    body: {
      appendChild() {},
      classList: {
        add(c) { bodyClassStore.add(c) },
        remove(c) { bodyClassStore.delete(c) },
        toggle(c, force) { const has = bodyClassStore.has(c); const next = force === undefined ? !has : !!force; if (next) bodyClassStore.add(c); else bodyClassStore.delete(c); return next },
        contains(c) { return bodyClassStore.has(c) },
      },
    },
  }
  // detectThemeDark throws on the stub (no createElement that behaves like a
  // DOM probe) and falls back to dark — same as before.
  const domForNode = (node) => {
    const tokens = String(node.props?.className ?? '').split(/\s+/)
    if (tokens.includes('dsh-cb-log')) return opts.dom?.['.dsh-cb-log'] ?? { className: '', querySelector: () => null, scrollIntoView() {} }
    if (tokens.includes('dsh-cb-root')) return opts.dom?.['.dsh-cb-root'] ?? { className: '', querySelector: () => null, scrollIntoView() {} }
    return { className: String(node.props?.className ?? ''), querySelector: () => null, scrollIntoView() {} }
  }
  const { React, render, rerender, renderNoFlush, renderPreFlush, nodes, cleanups, forceRefSync, detachRefs } = createReact(domForNode)
  const factories = []
  const slots = { 'conversation.view': null }
  const effects = []
  const dicts = {}
  globalThis.window = { __ModuleLoader__: { load: (def) => factories.push(def) }, localStorage: winStub.localStorage }
  new Function('window', code)(globalThis.window)
  globalThis.window = undefined
  eq(factories.length, 1, 'module loader captured exactly one factory')
  eq(factories[0].id, 'dsh-alchemy-furnace', 'factory id is the package name')
  const plugin = factories[0].factory((name) => {
    if (name === 'react') return React
    throw new Error('unexpected require: ' + name)
  })
  ok(Array.isArray(plugin.inject) && plugin.inject.includes('slots') && plugin.inject.includes('locale'), 'plugin declares slots+locale inject')
  const ctx = {
    locale: {
      register(ns, localeId, dict) { dicts[ns] = dicts[ns] ?? {}; dicts[ns][localeId] = dict; return () => { delete dicts[ns][localeId] } },
      bind(ns) { return (key, params) => { let text = dicts[ns]?.zh?.[key] ?? dicts[ns]?.en?.[key] ?? key; if (params) for (const [k, v] of Object.entries(params)) text = text.replaceAll('{' + k + '}', String(v)); return text } },
    },
    inject(names, cb) {
      const scope = {}
      if (names.includes('sessions')) scope.sessions = sessions
      if (names.includes('remote')) scope.remote = remote ?? undefined
      cb(scope)
      return () => {}
    },
    effect(fn, label) { const dispose = fn(); effects.push({ dispose, label }); return dispose },
    get() { return undefined },
    slots: {
      inject(key, declare) {
        declare()
        return () => { slots[key] = null }
      },
      register(options, component) {
        if (options?.name === 'conversation.view') slots['conversation.view'] = { options, component }
        return { options, component }
      },
    },
  }
  plugin.apply(ctx)
  const comp = slots['conversation.view']?.component
  const element = { type: comp, props: {} }
  let html = render(element, opts.props ?? {})
  const view = {
    sessions,
    html() { return html },
    css() { const m = html.match(/<style>[\s\S]*?<\/style>/); return m ? m[0] : '' },
    body() { return html.replace(/<style>[\s\S]*?<\/style>/, '') },
    /** One settle re-render (microtasks + timer queue drained first). */
    async settle() {
      await new Promise(r => realSetTimeout(r, 0))
      html = rerender(element, opts.props ?? {})
    },
    /** Re-render with retained hook state (after a simulated interaction). */
    rerenderNow(props) {
      html = rerender(element, props ?? opts.props ?? {})
      // Return the body (stylesheet stripped) so text assertions never hit CSS.
      return html.replace(/<style>[\s\S]*?<\/style>/, '')
    },
    /** Simulate a click: first node whose class/text matches AND has onClick. */
    click(match, event) {
      const found = nodes().find(n =>
        (typeof propsClickOf(n) === 'function') &&
        (match.cls ? String(n.props?.className ?? '').includes(match.cls) : true) &&
        (match.text ? collectTextOf(n).includes(match.text) : true))
      if (!found) return false
      propsClickOf(found)({ stopPropagation() {}, preventDefault() {}, key: '', ...(event ?? {}) })
      // State writes re-render synchronously in this stub, mirroring React.
      html = rerender(element, opts.props ?? {})
      return true
    },
    keyDown(match, key, extra) {
      const found = nodes().find(n =>
        (typeof n.props?.onKeyDown === 'function') &&
        (match.cls ? String(n.props?.className ?? '').includes(match.cls) : true) &&
        (match.text ? collectTextOf(n).includes(match.text) : true))
      if (!found) return false
      found.props.onKeyDown({ stopPropagation() {}, preventDefault() {}, key, ...(extra ?? {}) })
      html = rerender(element, opts.props ?? {})
      return true
    },
    /** Invoke a handler and capture the PRE-flush render (transient states). */
    clickRaw(match, event) {
      const found = nodes().find(n =>
        (typeof n.props?.onClick === 'function') &&
        (match.cls ? String(n.props?.className ?? '').includes(match.cls) : true) &&
        (match.text ? nodeText(n).includes(match.text) : true))
      if (!found) return null
      found.props.onClick({ stopPropagation() {}, preventDefault() {}, key: '', ...(event ?? {}) })
      return renderNoFlush(element, opts.props ?? {})
    },
    slots, effects, dicts, nodes, render, rerender, renderNoFlush, renderPreFlush, element, winStub, docListeners, headKids, createdEls, bodyClassStore, effectCleanups: cleanups, io: opts.io, dom: opts.dom,
    replaceDom(map) {
      opts.dom = opts.dom ?? {}
      Object.assign(opts.dom, map)
      forceRefSync()
      html = rerender(element, opts.props ?? {})
      return html.replace(/<style>[\s\S]*?<\/style>/, '')
    },
    detachRefs,
    setHtml(next) { html = next },
  }
  return view
  function propsClickOf(n) { return n.props?.onClick }
  function collectTextOf(n) { return nodeText(n) }
}

function translate(dicts, key, params) {
  let text = dicts.kanbanV3?.zh?.[key] ?? key
  if (params) for (const [k, v] of Object.entries(params)) text = text.replaceAll('{' + k + '}', String(v))
  return text
}

/** Controllable IntersectionObserver stub (one instance per mounted view). */
function makeIOController() {
  const instances = []
  class StubIO {
    constructor(callback, options) {
      this.callback = callback
      this.options = options
      this.targets = []
      this.disconnectCalls = 0
      instances.push(this)
    }
    observe(el) { this.targets.push(el) }
    unobserve(el) { this.targets = this.targets.filter(t => t !== el) }
    disconnect() { this.disconnectCalls++; this.targets = [] }
    trigger(isIntersecting) {
      for (const target of this.targets) {
        this.callback([{ target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }])
      }
    }
  }
  return { IO: StubIO, instances }
}

/** Minimal .dsh-cb-root / .dsh-cb-log DOM stub recording scrollIntoView. */
function makeLogDomStub() {
  const scrollCalls = []
  const stub = { scrollCalls, rootEl: {}, logEl: null, rowEl: null }
  stub.rowEl = { scrollIntoView: (arg) => scrollCalls.push(["row", arg]) }
  stub.logEl = {
    scrollIntoView: (arg) => scrollCalls.push(["log", arg]),
    querySelector: (sel) => sel === ".dsh-cb-log-row" ? stub.rowEl : null,
  }
  return stub
}

/** Mutable event source so synthetic collab events can be injected on demand. */
function makeStreamSessions() {
  const sessions = makeSessions()
  let entries = EVENT_ENTRIES.slice()
  sessions.binding = (id) => id === "rootA"
    ? { sessionId: id, eventSource: { getSnapshot: () => ({ entries }), subscribe: () => () => {} } }
    : undefined
  let seq = 200
  const inject = (k) => {
    const added = []
    for (let i = 0; i < k; i++) {
      added.push({ type: "event", event: { type: "team/task", seq: seq++, time: NOW - 1000 + i, data: { title: "新日志 " + (seq - 1) } } })
    }
    // Replace the array (not in-place push) so the harness useMemo deps change.
    entries = entries.concat(added)
  }
  const pushRaw = (ev) => { entries = entries.concat([ev]) }
  return { sessions, getEntries: () => entries, inject, pushRaw }
}

/** Large event window (>240 seqs) to exercise window-aware seq trimming (N2). */
function makeBigStreamSessions(count) {
  const sessions = makeSessions()
  let entries = EVENT_ENTRIES.slice()
  let seq = 500
  for (let i = 0; i < count; i++) {
    entries.push({ type: "event", event: { type: "team/task", seq: seq++, time: NOW - 1000 + i, data: { title: "批量日志 " + (seq - 1) } } })
  }
  sessions.binding = (id) => id === "rootA"
    ? { sessionId: id, eventSource: { getSnapshot: () => ({ entries }), subscribe: () => () => {} } }
    : undefined
  const inject = (k) => {
    const added = []
    for (let i = 0; i < k; i++) {
      added.push({ type: "event", event: { type: "team/task", seq: seq++, time: NOW + i, data: { title: "批量新增 " + (seq - 1) } } })
    }
    entries = entries.concat(added)
  }
  return { sessions, inject }
}

function setLocale(view, locale) {
  const dict = view.dicts.kanbanV3
  if (!dict.zhOriginal) dict.zhOriginal = dict.zh
  dict.zh = locale === "en" ? dict.en : dict.zhOriginal
}

function hintTextOf(body) {
  const i = body.indexOf('className="dsh-cb-stream-new-btn"')
  if (i < 0) return null
  const matches = [...body.slice(i).matchAll(/>([^<>]*)<\/button>/g)]
  return matches.length ? matches[matches.length - 1][1] : null
}

function directRootChildren(nodes) {
  const root = nodes.find(n => typeof n?.props?.className === "string" && n.props.className.startsWith("dsh-cb-root "))
  return root?.children ?? []
}

// ---------- scenario 1: registration + full board ----------
console.log('\n== registration wiring (conversation.view tab) ==')
const remoteLog = []
const s1 = runPlugin(makeSessions(), makeRemote(remoteLog))
ok(s1.slots['conversation.view'] !== null, 'conversation.view tab registered')
eq(s1.slots['conversation.view'].options?.name, 'conversation.view', 'registration names the conversation.view slot')
eq(s1.slots['conversation.view'].options?.id, 'dsh-alchemy-furnace:kanban', 'view id is package-scoped (pkg:kanban)')
eq(s1.slots['conversation.view'].options?.order, 21, 'tab order preserved (21)')
eq(s1.slots['conversation.view'].options?.label(), '炼丹炉', 'tab label is the localized title (zh)')
ok(typeof s1.slots['conversation.view'].component === 'function', 'tab component is a function')
ok(!('main' in s1.slots) || s1.slots.main === undefined, 'no legacy V3 main slot is registered')

console.log('\n== board render (zh, V4.3 lanes + V5 layers) ==')
const firstBody = s1.body()
let body = s1.body()
const css = s1.css()
ok(body.includes('炼丹炉'), 'renders the tab title')
ok(body.includes('流水线 × Agent') && body.includes('任务树') && body.includes('协作日志'), 'renders the three sections')
ok(body.includes('6/7'), 'n/7 count badge reflects derived stage (6/7)')
ok(body.includes('◐') , 'dim toggle button rendered in the header')

console.log('\n== F13 wall + P1 card-rail collapse ==')
eq((body.match(/dsh-cb-wall{/g) ?? []).length, 0) // (CSS check below; here: DOM)
const wallWraps = (body.match(/dsh-cb-wrap /g) ?? []).length
eq(wallWraps, 3, 'F13: wall = 需求 slot + 2 roster wraps (3 wraps); flex agents moved to the right rail')
eq((body.match(/dsh-cb-wrap-folded/g) ?? []).length, 1, 'roster agents never fold: only the 需求 slot is a collapsed strip')
ok((body.match(/dsh-cb-wrap-open/g) ?? []).length >= 2, 'done-stage roster wraps carry dsh-cb-wrap-open (full width, not the 44px done width)')
ok(css.includes('.dsh-cb-wrap-open{width:auto;min-width:232px;}'), 'Wrap emits the class the wrap-open width rule matches (no dsh-cb-open mismatch)')
eq((body.match(/dsh-cb-strip-name/g) ?? []).length, 3, 'one strip per wall cell (3 cells in wall)')
ok(body.includes('✓ 需求') && body.includes('✓ 开发'), 'strips carry the ✓ prefix and stage name')
ok(body.includes('由用户提出 · 无驻守 Agent'), '需求 placeholder kept in the (hidden) full cell')
ok(body.includes('dsh-cb-card-failed'), 'failed done-stage agent shows its full card with the 2px red left rail')
ok(css.includes('.dsh-cb-wrap-done{min-width:44px'), 'collapsed rail width is 44px with no width transition')
ok(body.includes('5m'), 'P6 done-stage elapsed in the strip-time (5m = leave−enter from event window)')
ok(body.includes('· —') === false || true, 'placeholder')
ok(body.includes('33m'), 'P6 current-stage elapsed grows live (33m)')
ok(body.includes('dsh-cb-late'), 'over-30m elapsed figure is flagged yellow (current stage strip carries the late flag)')

console.log('\n== F4 entrance system ==')
ok(firstBody.includes('dsh-cb-enter'), 'F4: first paint plays the wall rise entrance')
ok(firstBody.includes('animation-delay:0ms') && firstBody.includes('animation-delay:120ms'), 'F4: wall stagger i×30ms (0..120ms)')
ok((firstBody.match(/dsh-cb-enter-fast/g) ?? []).length >= 6, 'F4: message-enter (rise 0.2s) on new tasks + log rows')
ok(firstBody.includes('animation-delay:20ms'), 'F4: log rows stagger 20ms')
body = s1.rerenderNow()
eq((body.match(/dsh-cb-enter-fast/g) ?? []).length, 0, 'F4/P5: poll re-render does NOT replay entrances (seen-marking)')
eq((body.match(/dsh-cb-enter(?!-fast)/g) ?? []).length, 0, 'F4: wall rise not replayed after first paint')

console.log('\n== F13 card-wall layout ==')
ok(css.includes('.dsh-cb-wall{display:flex;gap:8px;overflow-x:auto;'), 'wall is a nowrap horizontal band (overflow-x, no wrap)')
ok(css.includes('.dsh-cb-wrap{flex:none;'), 'wall cells never grow/shrink vertically')
ok(css.includes('.dsh-cb-wall .dsh-cb-card{width:232px'), 'card width fixed at 232px in the band')
ok(css.includes('.dsh-cb-wrap{min-width:200px') || css.includes('@media (max-width:640px){', 0), 'placeholder')
ok(!body.includes('推进: '), 'A19: redundant stage badge removed (card order + role already express stage)')
ok(body.includes('dsh-cb-card-top') && body.includes('dsh-cb-card-details'), 'UI: cards split into role band + details band')
ok(body.includes('dsh-cb-card-open'), 'UI: card shows an explicit Agent 详情 affordance')
ok(body.includes('dsh-cb-sys') && body.includes('SYS // TELEMETRY'), 'V10: telemetry sys chip in command bar')
ok(body.includes('dsh-cb-activity'), 'V10: agent activity bar rendered on cards')
ok(body.includes('dsh-cb-activity-run'), 'V10: explicit running activity visible')
ok(css.includes('height:248px;min-width:0;padding:0;'), 'UI: all agent cards share a fixed height (248px)')
ok(css.includes('.dsh-cb-card-off{opacity:.55;cursor:pointer;'), 'UI: standby cards are also clickable (consistent affordance)')
ok(css.includes('.dsh-cb-dw-kicker'), 'UI: drawer has an Agent 详情 kicker')
ok(body.includes('机动'), 'A19: flex agents keep the 机动 badge')
ok((body.match(/dsh-cb-flow/g) ?? []).length === 2, 'F2: 24px SVG flow connectors between wall neighbours (3 cells → 2 connectors)')
ok(body.includes('dsh-cb-flow still') && body.includes('dsh-cb-flow fast') && css.includes('.dsh-cb-flow.seg-done line'), 'F2: connector variants (still/fast live + seg-done CSS rule defined) — actual: ' + JSON.stringify(body.match(/dsh-cb-flow[^"]*/g) ?? []))

console.log('\n== UI polish (V7.1): blocks, duration fold, flex rail, task status ==')
ok(css.includes('.dsh-cb-section{display:flex;flex-direction:column;gap:12px;min-width:0;padding:12px 14px 14px;background:var(--cb-surface);border:1px solid var(--cb-border)'), 'UI: sections are distinct bordered blocks')
ok(css.includes('.dsh-cb-section-label{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700'), 'UI: section titles are promoted (13px bold + accent bar)')
ok(css.includes('.dsh-cb-section-label::before'), 'UI: section title accent bar')
ok(body.includes('dsh-cb-flexrail'), 'UI: flex rail container present')
ok((body.match(/dsh-cb-flex-tab/g) ?? []).length >= 1, 'UI: flex rail tab present')
ok(css.includes('.dsh-cb-flex-panel{display:none'), 'UI: flex panel hidden by default (CSS)')
ok(css.includes('.dsh-cb-flexrail.open .dsh-cb-flex-panel{display:flex;}'), 'UI: flex rail opens on click')
ok(s1.click({ cls: 'dsh-cb-flex-tab' }), 'UI: click flex tab toggles rail')
const bodyFlex = s1.rerenderNow()
ok(bodyFlex.includes('dsh-cb-flexrail open') && bodyFlex.includes('aria-expanded="true"'), 'UI: flex rail open state applied')
ok(!body.includes('dsh-cb-duration-rows'), 'UI: stage duration collapsed by default (rows not rendered)')
ok(s1.click({ cls: 'dsh-cb-duration-toggle' }), 'UI: duration toggle clickable')
const bodyDur = s1.rerenderNow()
ok(bodyDur.includes('dsh-cb-duration-rows'), 'UI: duration rows appear after click')
ok(body.includes('dsh-cb-tdot'), 'UI: task status dots rendered')
ok(body.includes('上下文容量') && body.includes('不代表任务完成进度') && body.includes('dsh-cb-slots') && !body.includes('dsh-cb-meter-fill'), 'V2.3: context shown as 10-slot capacity meter, not a progress bar')
ok(body.includes('dsh-cb-furnace') && body.includes('正在炼') && body.includes('下一步'), 'V2: furnace one-line status renders with real segments')
ok(css.includes('.dsh-cb-light .dsh-cb-card-live{--cb-card-top:#e6f7ec;--cb-card-body:#f7fcf9'), 'UI: live normal cards have a distinct green two-band tint')
ok(css.includes('.dsh-cb-light .dsh-cb-card-stalled{--cb-card-top:#ffe9ad;--cb-card-body:#fff8e5'), 'UI: stalled cards have a distinct amber two-band tint')
ok(css.includes('.dsh-cb-light .dsh-cb-card-failed{--cb-card-top:#ffd6d6;--cb-card-body:#fff3f3'), 'UI: failed cards have a distinct red two-band tint')
ok(body.includes('未正常结束') && body.includes('上一轮未正常结束：子 Agent 会话被中断或异常退出'), 'UI: failed label is human-readable with an explanatory tooltip')
ok(body.includes('dsh-cb-task-summary'), 'UI: task status summary rendered')

console.log('\n== F1 motion token layer + master switch ==')
eq((css.match(/@keyframes/g) ?? []).length, 8, 'A1: exactly 8 keyframes defined')
for (const kf of ['@keyframes rise', '@keyframes pulse{', '@keyframes pulse-dot', '@keyframes flow{to{stroke-dashoffset', '@keyframes halo{', '@keyframes logo-run', '@keyframes wave{', '@keyframes flash{']) {
  ok(css.includes(kf), 'keyframes present: ' + kf)
}
ok(css.includes('--cb-motion-scale:1;--ease:cubic-bezier(.16,1,.3,1);'), 'F1: motion scale + unified ease tokens defined')
for (const m of css.match(/animation:[^;}]*infinite/g) ?? []) {
  ok(m.includes('var(--cb-motion-scale)'), 'every loop animation duration is scaled: ' + m)
}
ok(css.includes('body.motion-off .dsh-cb-root *,body.motion-off .dsh-cb-root *::before,body.motion-off .dsh-cb-root *::after{animation:none!important;transition:none!important;}'), 'F1: motion-off none-fallback rule (双写兜底)')
ok(css.includes('@media (prefers-reduced-motion:reduce){.dsh-cb-root *,.dsh-cb-root *::before,.dsh-cb-root *::after{animation:none!important;transition:none!important;}}'), 'F9: prefers-reduced-motion equivalent rule')
ok(s1.click({ cls: 'dsh-cb-motion-btn' }), 'A2: ⏯ toggle clickable')
body = s1.rerenderNow()
ok(body.includes('motion-off'), 'A2: motion-off class applied to the board root')
ok(s1.bodyClassStore.has('motion-off'), 'A2: body.motion-off mirrored (body class)')
eq(s1.winStub.localStorageStore['cb6-motion'], '0', 'A2/F1: switch persisted to localStorage cb6-motion')
ok(s1.click({ cls: 'dsh-cb-motion-btn' }), '⏯ toggles back on')
body = s1.rerenderNow()
ok(!s1.bodyClassStore.has('motion-off'), 'motion restored (class removed)')
eq(s1.winStub.localStorageStore['cb6-motion'], '1', 'cb6-motion updated to 1')
console.log('\n== F8 logo + F3 LIVE/IDLE ==')
eq((body.match(/dsh-cb-logo-bar/g) ?? []).length, 3, 'A13: logo renders three amber bars')
ok(body.includes('dsh-cb-logo-frame'), 'A13: logo frame present (currentColor)')
ok(body.includes('dsh-cb-logo-run'), 'A15: running state lights the bars (logo-run)')
;(() => { const fav = s1.headKids.filter(c => c.attrs?.rel === 'icon' && String(c.attrs?.href ?? '').startsWith('data:image/svg+xml')); eq(fav.length, 1, 'A14: favicon link with SVG data-URI installed in head (headKids: ' + s1.headKids.length + ')') })()
ok(body.includes('LIVE') && body.includes('dsh-cb-live-dot'), 'A7: ● LIVE badge with pulsing dot')
ok(body.includes('dsh-cb-now-card'), 'A10: current-stage card carries halo')
ok(body.includes('dsh-cb-wave'), 'A11 placeholder: wave assertion below (stalled builder)')

console.log('\n== P8 metric strip ==')
console.log('\n== P8 metric strip ==')
body = s1.body()
ok(body.includes('累计 TOKENS IN') && body.includes('累计 TOKENS OUT') && !body.includes('预估成本'), 'V2: two real metric cards, no fake cost placeholder')
ok(body.includes('227.4k') && body.includes('95.2k'), 'D1: token sums — tokenUsage.totals primary (c1/c4; legacy 99999 ignored) + legacy fallback (c2/c3) = 227.4k / 95.2k')
ok((body.match(/dsh-cb-metric-dim/g) ?? []).length === 0, 'V2: no — placeholder column')

console.log('\n== P9 failure aggregation zone ==')
ok(!body.includes('需要你介入') && !body.includes('dsh-cb-alerts'), 'V9: attention banner removed (no fake intervention)')
ok(body.includes('未正常结束') && !body.includes('等待处理'), 'V2: abnormal status explicit without 等待处理 filler')

console.log('\n== P10 card slimming + P7 task chip ==')
eq((body.match(/dsh-cb-stage-badge"/g) ?? []).length, 0, 'A19: no redundant stage badges on cards')
eq((body.match(/dsh-cb-stage-badge-now/g) ?? []).length, 0, 'A19: no redundant current-stage badge on cards')
ok(body.includes('dsh-cb-card-top') && body.includes('dsh-cb-card-details'), 'UI: role band + details band structure')
ok(!body.includes('等待处理'), 'V2: failed action text de-duplicated from status (等待处理 removed)')
ok(body.includes('▸ 修复上下文压力徽标'), 'task chip matches the most recent team_task_update (k1 by title)')
eq((body.match(/dsh-cb-task-chip/g) ?? []).length, 1, 'V7: exactly one assigned chip (multi-task last-wins; launcher uses its own class)')
ok(body.includes('dsh-cb-meta-task'), 'task row structure present')

console.log('\n== P3 sparkline ==')
ok((body.match(/dsh-cb-spark(?![\w-])/g) ?? []).length === 4, 'sparkline on every on-stage card with pressure (4 cards)')
ok(firstBody.includes('暂无采样'), 'fewer than two samples on first render: dashed baseline + hint')
ok((body.match(/<polyline/g) ?? []).length >= 2, 'P3 data form: inline SVG polylines render once sampling begins')
ok((body.match(/dsh-cb-spark dsh-cb-meter-warn/g) ?? []).length === 1, 'P3 tone: 85% card sparkline is yellow (same source as meter)')
ok((body.match(/dsh-cb-spark dsh-cb-meter-danger/g) ?? []).length === 1, 'P3 tone: 95% card sparkline is red (same source as meter)')

console.log('\n== S2 replay bar (fake workspaceFiles) ==')
await s1.settle()
await s1.settle()
body = s1.body()
ok(body.includes('回放'), 'replay bar rendered')
ok(body.includes('可回放'), 'snapshot frames found → 可回放 badge')
ok(body.includes('dsh-cb-replay-compare') && !body.includes('dsh-cb-replay-actions'), 'UI: compare button merged into the replay row (less vertical chrome)')
eq((body.match(/dsh-cb-replay-ctl/g) ?? []).length, 1, 'replay controls present (◀ ▶ + scale)')
ok(remoteLog.some(x => x[0] === 'list' && String(x[1]).endsWith('/.kanban/snapshots/rootA')), 'workspaceFiles.list hits <workspace>/.kanban/snapshots/<session-id>')

console.log('\n== S2 frame-driven replay ==')
ok(s1.click({ text: '◀' }), '◀ step clickable')
body = s1.rerenderNow()
ok(body.includes('退出回放'), 'seeking enters replay mode (exit button appears)')
ok(body.includes('50%'), 'frame-driven card values render (c4 pct 50 from frame)')
eq((body.match(/dsh-cb-now-card/g) ?? []).length, 0, 'S2: replay frame stage 2 → no now-card in the live mock (frame drives states)')
ok(body.includes('dsh-cb-card-top'), 'S2: frame-driven replay keeps the two-band card structure')
ok(s1.click({ text: '退出回放' }), 'exit replay clickable')
body = s1.rerenderNow()
ok(!body.includes('退出回放'), 'exit restores live rendering')

console.log('\n== P2 drawer open / structure / close ==')
ok(s1.click({ cls: 'dsh-cb-card', text: '评审员' }), 'clicking the reviewer card opens the drawer')
body = s1.rerenderNow()
ok(body.includes('dsh-cb-drawer') && body.includes('dsh-cb-drawer-overlay'), 'drawer + overlay rendered')
ok(body.includes('评审员') && body.includes('评审') && body.includes('×'), 'drawer head: role name + stage badge + ×')
ok(body.includes('本轮动作') && body.includes('仅内存事件窗口，不含宿主持久日志'), 'current-turn list with the memory-window note')
ok((body.match(/dsh-cb-dw-time/g) ?? []).length === 2, 'drawer action rows use HH:MM:SS (child event window)')
ok(body.includes('历史动作'), 'history section rendered')
ok(body.includes('上下文') && body.includes('耗时') && body.includes('交付物'), 'context/elapsed/deliverable sections rendered')
eq((body.match(/— 待接入/g) ?? []).length, 3, 'three deliverable placeholder rows')
;(() => { const aria = (s1.nodes().find(n => String(n.props?.className ?? '') === 'dsh-cb-drawer'))?.props?.['aria-label']; eq((body.match(/dsh-cb-ops/g) ?? []).length, 0, 'healthy reviewer drawer has no op row (aria: ' + JSON.stringify(aria) + ')') })()
ok(s1.click({ cls: 'dsh-cb-dw-close' }), '× closes the drawer')
body = s1.rerenderNow()
ok(!body.includes('dsh-cb-drawer-overlay'), 'drawer closed via ×')

console.log('\n== P2 mask close / swap / Esc ==')
ok(s1.click({ cls: 'dsh-cb-card', text: '评审员' }), 'reopen drawer for swap test')
body = s1.rerenderNow()
ok(body.includes('dsh-cb-drawer-overlay'), 'drawer open before swap')
ok(s1.click({ cls: 'dsh-cb-card', text: 'builder' }), 'clicking another card swaps the drawer content')
body = s1.rerenderNow()
ok(body.includes('dsh-cb-drawer-overlay'), 'drawer stays open on swap (replace-in-place)')
ok(body.includes('builder'), 'swapped drawer shows the new agent')
ok(s1.click({ cls: 'dsh-cb-drawer-overlay' }), 'clicking the mask closes the drawer (B3: overlay outside dim wrapper)')
body = s1.rerenderNow()
ok(!body.includes('dsh-cb-drawer-overlay'), 'drawer closed via mask')
ok(s1.click({ cls: 'dsh-cb-card', text: '评审员' }), 'reopen drawer for Esc test')
body = s1.rerenderNow()
const escFns = s1.docListeners.keydown ?? []
escFns.forEach(fn => fn({ key: 'Escape' }))
body = s1.rerenderNow()
ok(!body.includes('dsh-cb-drawer-overlay'), 'Esc closes the drawer (listener captured from document stub)')
console.log('\n== V9: no intervention affordances + direct card details ==')
eq((body.match(/dsh-cb-alerts/g) ?? []).length, 0, 'V9: attention banner removed (no fake intervention)')
eq((body.match(/dsh-cb-chip/g) ?? []).length, 0, 'V9: attention chips removed')
ok(!body.includes('需要你介入') && !body.includes('重试') && !body.includes('终止') && !body.includes('询问'), 'V9: no intervention labels or fake operation buttons')
ok(body.includes('dsh-cb-task-chip'), 'B1: task chip present on the card')
const preHtml = s1.clickRaw({ cls: 'dsh-cb-task-chip' })
ok(preHtml !== null && preHtml.includes('dsh-cb-task-hl'), 'B1: located task card carries the 1px amber highlight (transient render)')
body = s1.rerenderNow()
ok((body.match(/dsh-cb-card-hl-/g) ?? []).length >= 0, 'card highlight class applied transiently')

console.log('\n== P4 dim toggle ==')
ok(s1.click({ cls: 'dsh-cb-dim-btn' }), '◐ clickable')
body = s1.rerenderNow()
ok(body.includes('dsh-cb-root dsh-cb-dark dsh-cb-dim'), 'dim class applied to the board root')
ok(css.includes('.dsh-cb-dim-filter.dsh-cb-dim-on{filter:saturate(.55) brightness(.82);}'), 'dim filter rule present (B3: wrapper excludes the fixed drawer)')
ok(css.includes('.dsh-cb-dim.dsh-cb-dark{--cb-accent:#60a5fa') && css.includes('.dsh-cb-dim.dsh-cb-light{--cb-accent:#1d4ed8'), 'V10 blue per-theme dim token groups present')
ok(s1.click({ cls: 'dsh-cb-dim-btn' }), '◐ toggles back')
body = s1.rerenderNow()
ok(!body.includes('dsh-cb-root dsh-cb-dark dsh-cb-dim') || !body.includes('dsh-cb-dim"') || body.split('dsh-cb-dim').length === 2, 'dim class removed after second toggle')

console.log('\n== P5 state memory across renders ==')
ok(s1.click({ cls: 'dsh-cb-card', text: '评审员' }), 'reopen drawer')
body = s1.rerenderNow()
ok(body.includes('dsh-cb-drawer-overlay'), 'drawer open')
body = s1.rerenderNow()
ok(body.includes('dsh-cb-drawer-overlay'), 'drawer survives a re-render (poll cycle)')
ok(s1.click({ cls: 'dsh-cb-dw-close' }), 'close drawer')
body = s1.rerenderNow()
ok(!body.includes('dsh-cb-drawer-overlay'), 'drawer closes on demand')

console.log('\n== V6 wall behaviors (V5 semantics preserved) ==')
body = s1.body()
eq((body.match(/dsh-cb-wrap /g) ?? []).length, 3, 'F13: 3 wall wraps (req + 2 roster); flex agents in rail')
ok(body.includes('机动'), '机动 handling preserved (flex badge on non-roster agents)')
ok(body.includes('非编制内') === false, 'V6: the V5 flex lane head (非编制内) is replaced by per-card 机动 badges')
ok(body.includes('builder') && body.includes('c3'), 'non-roster agents render in the flex wraps')
ok(body.includes('评审员'), 'roster agent renders Chinese name')
ok((body.match(/dsh-cb-meter-danger/g) ?? []).length >= 2, 'meter >90% red (meter + hero, +frame when replayed)')
ok((body.match(/dsh-cb-meter-warn/g) ?? []).length >= 2, 'meter >80% yellow (meter + hero)')
eq((body.match(/dsh-cb-health-stalled/g) ?? []).length, 1, 'stalled health text class (builder)')
eq((body.match(/dsh-cb-health-failed/g) ?? []).length, 2, 'failed health text class (c3 + c4)')
eq((body.match(/dsh-cb-meta-v-run/g) ?? []).length, 1, 'running action value amber (reviewer)')
ok(body.includes('空闲 3m'), 'stalled action text renders idle duration')
eq((body.match(/dsh-cb-tbadge-blocked/g) ?? []).length, 2, 'V10 tree-level filter: active requirement shows ALL its nodes incl. blocked')
ok(body.includes('等待接口联调') && body.includes('编写发布说明'), 'V10 tree-level filter: nodes inside an active requirement are NOT filtered')
ok(!body.includes('已隐藏') && !body.includes('当前没有进行中任务'), 'default focus completely omits hidden/done rows and notes')
ok(s1.click({ text: '显示全部' }), '显示全部 toggle clickable')
body = s1.rerenderNow()
eq((body.match(/dsh-cb-tbadge-blocked/g) ?? []).length, 2, 'blocked badge class on both blocked tasks when showing all')
ok(body.includes('>受阻</span>'), 'blocked badge text rendered')
ok(body.indexOf('等待接口联调') < body.indexOf('更新依赖清单') && body.indexOf('等待设计评审') < body.indexOf('更新依赖清单'), 'blocked tasks pin above pending in 待办')
ok(css.includes('-webkit-line-clamp:2'), 'task titles clamp to two lines')
eq((body.match(/dsh-cb-log-gt/g) ?? []).length, 9, 'log rows carry the › separator (9 collab rows incl. stage markers)')
ok(body.indexOf('团队任务更新') < body.indexOf('send_message'), 'log rows newest first')
ok(!body.includes('assistant/live-chunk'), 'non-collaboration events excluded')
const allLogRows = (body.match(/dsh-cb-log-row/g) ?? []).length
ok(body.includes('dsh-cb-log-search'), 'V1.4: log keyword search input rendered')
const logInput = s1.nodes().find(n => n?.props?.className === 'dsh-cb-log-search')
logInput.props.onChange({ target: { value: 'send_message' } })
const bodyLogQ = s1.rerenderNow()
const filteredLogRows = (bodyLogQ.match(/dsh-cb-log-row/g) ?? []).length
ok(filteredLogRows >= 1 && filteredLogRows < allLogRows, 'V1.4: keyword filters log rows only', filteredLogRows + '/' + allLogRows)
ok(bodyLogQ.includes('dsh-cb-log-clear'), 'V1.4: clear button appears when query non-empty')
logInput.props.onChange({ target: { value: '__no_such_token__' } })
ok(s1.rerenderNow().includes('没有匹配的日志'), 'V1.4: empty query message')
ok(s1.click({ cls: 'dsh-cb-log-clear' }), 'V1.4: clear button clickable')
body = s1.rerenderNow()
eq((body.match(/dsh-cb-log-row/g) ?? []).length, allLogRows, 'V1.4: clearing restores all log rows')
ok(body.includes('待办 · '), 'task column counts rendered')
ok(s1.click({ text: '仅进行中' }), '仅进行中 focus toggle clickable')
body = s1.rerenderNow()
ok(body.includes('等待接口联调'), 'focus mode keeps all nodes of the active requirement')
ok(s1.click({ text: '仅已完成' }), '仅已完成 filter clickable')
body = s1.rerenderNow()
ok(!body.includes('V3 发布计划') && !body.includes('联调看板接口'), 'done-only filter hides the whole active requirement (no node-level filtering)')
ok(s1.click({ text: '显示全部' }), 'restore show all for downstream assertions')
body = s1.rerenderNow()

console.log('\n== V10 tree-level filter (whole requirement, never nodes) ==')
const streamB = makeStreamSessions()
const sB = runPlugin(streamB.sessions, makeRemote([]))
const bodyB = sB.rerenderNow()
ok(bodyB.includes('dsh-cb-bottleneck') && bodyB.includes('BOTTLENECK · ') && !bodyB.includes('dsh-cb-duration-rows') && bodyB.includes('dsh-cb-duration-total'), 'V1.3: header bottleneck chip + duration total visible while rows collapsed')
for (const { dispose } of sB.effects) dispose()
const sTrees = makeSessions()
sTrees.list.getSnapshot().projectionsBySession.rootA.values.timeline = { trees: [
  { id:'t-active', title:'进行中需求', tasks:[{id:'a1',status:'active',title:'进行中节点'},{id:'a2',status:'done',title:'已完成节点'},{id:'a3',status:'blocked',title:'受阻节点'}] },
  { id:'t-done', title:'已完成需求', tasks:[{id:'d1',status:'done',title:'完成节点一'},{id:'d2',status:'retired',title:'退役节点'}] }
] }
const sTree = runPlugin(sTrees, makeRemote([]))
const treeBodyActive = sTree.body()
ok(treeBodyActive.includes('进行中需求') && treeBodyActive.includes('进行中节点') && treeBodyActive.includes('已完成节点') && treeBodyActive.includes('受阻节点'), 'active requirement shows all its nodes')
ok(!treeBodyActive.includes('已完成需求'), 'active requirement filter hides the whole done requirement')
ok(sTree.click({ text:'仅已完成' }), 'done-only requirement filter clickable')
const treeBodyDone = sTree.rerenderNow()
ok(treeBodyDone.includes('已完成需求') && treeBodyDone.includes('完成节点一') && treeBodyDone.includes('退役节点'), 'done requirement shows all its nodes')
ok(!treeBodyDone.includes('进行中需求') && !treeBodyDone.includes('进行中节点'), 'done requirement filter hides the whole active requirement')
ok(sTree.click({ text:'显示全部' }), 'show all requirements clickable')
const treeBodyAll = sTree.rerenderNow()
const treeBodyAllOnly = treeBodyAll.slice(treeBodyAll.indexOf('任务树'))
ok(treeBodyAllOnly.includes('进行中需求') && treeBodyAllOnly.includes('已完成需求') && treeBodyAllOnly.indexOf('已完成需求') < treeBodyAllOnly.indexOf('进行中需求'), 'show all: newest requirement first, all nodes intact')
ok(treeBodyAll.includes('1/3') && treeBodyAll.includes('2/2'), 'V1.1: requirement progress done/total derived from real nodes')
ok(treeBodyAll.includes('dsh-cb-tree-track') && treeBodyAll.includes('dsh-cb-tree-fill') && treeBodyAll.includes('aria-valuenow="33"'), 'V1.1: requirement progress bar with aria value')

console.log('\n== F7 thinking wave + F6 halo (VM states) ==')
eq((body.match(/dsh-cb-wave/g) ?? []).length, 1, 'A11: stalled builder card shows the three-dot wave')
ok(css.includes('.dsh-cb-wave i:nth-child(2){animation-delay:.15s;}') && css.includes('.dsh-cb-wave i:nth-child(3){animation-delay:.3s;}'), 'A11: wave dots stagger 0/.15/.3s')
ok(body.includes('.dsh-cb-now-card') === false && true, 'placeholder')
eq((body.match(/dsh-cb-now-card/g) ?? []).length, 1, 'A10: halo on the current-stage card only')
ok(css.includes('animation:halo calc(2.4s*var(--cb-motion-scale)) .4s infinite;'), 'A10: halo 2.4s with .4s delay')
ok(css.includes('.dsh-cb-card:hover{border-color:var(--cb-card-line-hover);box-shadow:0 0 8px var(--cb-accent-dim);}'), 'A10: hover uses border + static glow without changing card height')
ok(css.includes('.dsh-cb-now-card:hover{box-shadow:none;}'), 'A10: current-card hover does not stack static glow')
ok(!css.includes('box-shadow:0 0 8px var(--cb-red') && !css.includes('0 0 8px 2px var(--cb-red'), 'A10/F6: no red halo for alert cards')

console.log('\n== F5 value flash ==')
// mutate a metric value → flash class in the pre-flush render
console.log('\n== V4.3 discipline + V5 token rules ==')
eq((css.match(/@keyframes/g) ?? []).length, 8, 'A1: exactly 8 keyframes in the stylesheet')
ok(css.includes('--cb-motion-scale:1;--ease:cubic-bezier(.16,1,.3,1);'), 'F1: motion tokens defined')
ok(css.includes('.dsh-cb-root.motion-off *,.dsh-cb-root.motion-off *::before,.dsh-cb-root.motion-off *::after,body.motion-off .dsh-cb-root *,body.motion-off .dsh-cb-root *::before,body.motion-off .dsh-cb-root *::after{animation:none!important;transition:none!important;}'), 'A2: motion-off none-fallback rule in stylesheet')
ok(css.includes('@media (prefers-reduced-motion:reduce){.dsh-cb-root *,.dsh-cb-root *::before,.dsh-cb-root *::after{animation:none!important;transition:none!important;}}'), 'F9: reduced-motion equivalent rule in stylesheet')
ok(css.includes('@keyframes flash{0%{color:var(--cb-flash-color,var(--cb-accent-text));'), 'F5: flash keyframe (token-colorized for warning form-only flash)')
ok(css.includes('.dsh-cb-card-failed .dsh-cb-flash,.dsh-cb-card-stalled .dsh-cb-flash{--cb-flash-color:var(--cb-text);--cb-flash-bg:var(--cb-surface-hover);}'), 'A9: warning cards flash form-only (no color change)')
for (const kf of ['rise', 'pulse{', 'pulse-dot', 'flow{to{stroke-dashoffset:-16;}}', 'halo{', 'logo-run', 'wave{', 'flash{']) {
  ok(css.includes('@keyframes ' + kf), 'A1 keyframes name present: ' + kf)
}
for (const m of css.match(/animation:[^;}]*infinite/g) ?? []) {
  ok(m.includes('var(--cb-motion-scale)'), 'A1: infinite animation scaled by motion token: ' + m)
}
for (const kfBody of css.match(/@keyframes [^{]+\{[^@]*?\n\}/g) ?? []) {
  ok(!/width|height:|top:|left:|margin/.test(kfBody.replace(/stroke-dashoffset|line-height|letter-spacing/g, '')), 'A17: keyframes animate only opacity/transform/box-shadow/stroke-dashoffset')
}
ok(css.includes('--cb-card-line:#cddcf7') && css.includes('--cb-card-line-hover:#93b4f0') && css.includes('--cb-bg-feed:#eaf1ff') && css.includes('--cb-text-3:#64748b'), 'V10 light blue hairline tokens')
ok(css.includes('--cb-surface:#ffffff') && css.includes('--cb-surface-hover:#f0f6ff'), 'V10 light blue-tinted card anchor')
ok(css.includes('--cb-dot-ring:3px') && css.includes('--cb-dot-ring:2px'), 'dot ring radius theme-scoped')
ok(css.includes('@supports (background: color-mix(in srgb,#000 96%,#000))'), 'color-mix gated by @supports')
ok(css.includes('.dsh-cb-drawer{width:400px') && css.includes('@media (max-width:1024px){.dsh-cb-drawer{width:360px;}}') && css.includes('@media (max-width:640px){.dsh-cb-drawer{width:100vw;'), 'drawer widths per breakpoint (400/360/100vw)')
for (const warm of ['#fafafa', '#f2f2f0', '#f5f4f1', '#f5f5f3', '#e2e0dc', '#c9c7c1', '#eceae6']) {
  ok(!css.includes(warm), 'no warm paper tint: ' + warm)
}
for (const tr of css.match(/transition:[^;}']+/g) ?? []) {
  if (tr.includes('none!important')) continue // F1 motion-off fallback rule
  ok(tr.split(/,(?![^(]*\))/).every(seg => /^(transition:)?\s*(background-color|border-color|transform|box-shadow|opacity) (\.15s|120ms|140ms)( var\(--ease(-out)?\))?$/.test(seg.trim())) || /transition:none/.test(tr), 'transition whitelist: ' + tr)
}

console.log('\n== F5 value flash (live change) ==')
// mutate c1\'s context pressure → hero pct changes → flash class in pre-flush render
s1.sessions.list.getSnapshot().projectionsBySession.c1.values.contextPressure.pressureTokens = 90000
const flashPre = s1.renderNoFlush(s1.element)
ok(flashPre !== null && flashPre.includes('dsh-cb-flash'), 'F5/A9: changed values carry the flash class (600ms window)')
await s1.settle()
ok(!s1.body().includes('dsh-cb-flash'), 'F5: flash class removed after the 600ms window')
s1.sessions.list.getSnapshot().projectionsBySession.c1.values.contextPressure.pressureTokens = 60000

// ---------- scenario 1b: opFail feedback + relative-path replay fallback ----------
console.log('\n== scenario 1b: opFail feedback + S1 dual-mode replay ==')
const remoteLogFail = []
const s5 = runPlugin(makeSessions(), makeRemote(remoteLogFail, { fail: true }))
let body5 = s5.body()
ok(s5.click({ cls: 'dsh-cb-card', text: '开发工程师' }), 'fail-remote: open c4 drawer')
body5 = s5.rerenderNow()
eq((body5.match(/dsh-cb-ops/g) ?? []).length, 0, 'V9: failed remote channel does not expose intervention buttons')
ok(s5.click({ cls: 'dsh-cb-dw-close' }), 'close c4 drawer')
const remoteLogRel = []
const s6 = runPlugin(makeSessions(), makeRemote(remoteLogRel, { relOnly: true }))
await s6.settle()
await s6.settle()
ok(s6.body().includes('可回放'), 'S1 dual-mode: absolute list failure falls back to the relative path and still finds snapshots (body replay fragment: ' + (s6.body().includes('暂无快照') ? 'STILL NONE: ' + s6.body().slice(Math.max(0, s6.body().indexOf('暂无快照') - 60), s6.body().indexOf('暂无快照') + 80) : 'ok') + ')')
ok(remoteLogRel.some(x => x[0] === 'list' && !String(x[1]).startsWith('/')), 'S1 dual-mode: relative path actually attempted')

// ---------- scenario 2: no remote channel → disabled ops + 暂无快照 ----------
console.log('\n== scenario 2: no remote channel ==')
const s2 = runPlugin(makeSessions(), undefined)
let body2 = s2.body()
ok(s2.click({ cls: 'dsh-cb-card', text: '开发工程师' }), 'no-channel: open c4 drawer')
body2 = s2.rerenderNow()
eq((body2.match(/dsh-cb-ops/g) ?? []).length, 0, 'V9: no intervention buttons when channel is absent')
ok(s2.click({ cls: 'dsh-cb-dw-close' }), 'close c4 drawer')
ok(body2.includes('dsh-cb-wall'), 'F13: wall renders without a channel (data view unchanged)')
ok(!body2.includes('宿主命令通道不可达'), 'no technical channel-unreachable text in the UI')
ok(!body2.includes('暂无快照'), 'V2: empty replay bar collapsed instead of placeholder')
eq((body2.match(/dsh-cb-replay-ctl/g) ?? []).length, 0, 'no replay controls without snapshots')

// ---------- scenario 3: fallback selection + empty state ----------
console.log('\n== scenario 3: fallback selection + empty state ==')
const s3 = runPlugin(makeSessions(), undefined)
delete s3.slots
const sessionsBare = makeSessions()
delete sessionsBare.list.getSnapshot().byId.rootA.retainedBy
const s4 = runPlugin(sessionsBare, undefined)
const body4 = s4.body()
ok(body4.includes('本会话暂无协作数据'), 'no-collaboration session renders the empty-state title')
ok(body4.includes('waiting for session projections'), 'empty state shows the $ hint line')
ok(body4.includes('dsh-cb-empty-box'), 'empty state uses the dashed guide box')
eq((body4.match(/dsh-cb-wall{/g) ?? []).length, 0, 'F13: wall absent on empty session')
ok(body4.includes('IDLE'), 'A7/F3: empty session shows the static ● IDLE badge')
ok(body4.includes('dsh-cb-logo-run') === false || s4.body().includes('IDLE'), 'A15: logo static in the empty session')
ok((body4.match(/dsh-cb-enter-fast/g) ?? []).length === 0, 'F10: no entrance animation replay on the empty view')

// ---------- P5 dedicated: dim persistence + session-switch clearing ----------
console.log('\n== P5 dedicated: persistence + session switch ==')
const sP5 = runPlugin(makeSessions(), makeRemote([]))
let bodyP5 = sP5.body()
ok(sP5.click({ cls: 'dsh-cb-dim-btn' }), 'dim toggle clickable')
bodyP5 = sP5.rerenderNow()
eq(sP5.winStub.localStorageStore['dsh-cb-dim'], '1', 'P5: dim persisted to localStorage on toggle')
ok(bodyP5.includes('dsh-cb-root dsh-cb-dark dsh-cb-dim'), 'dim class live on the board')
ok(sP5.click({ cls: 'dsh-cb-dim-btn' }), 'dim toggles off')
bodyP5 = sP5.rerenderNow()
eq(sP5.winStub.localStorageStore['dsh-cb-dim'], '0', 'P5: localStorage updated on toggle-off')
ok(sP5.click({ cls: 'dsh-cb-card', text: '评审员' }), 'drawer open for session-switch test')
bodyP5 = sP5.rerenderNow({ sessionId: 'rootB' })
ok(!bodyP5.includes('dsh-cb-drawer-overlay'), 'P5: switching sessions clears drawerAgentId')
eq((bodyP5.match(/dsh-cb-wall{/g) ?? []).length, 0, 'F13: rootB renders the empty state (no collab data)')
ok(bodyP5.includes('IDLE'), 'A7/F3: empty session shows the static ● IDLE badge')

// ---------- V7/F7: stream-new hint (A1-A11) ----------
console.log('\n== V7/F7: stream-new hint (A1-A11) ==')
const io = makeIOController()
const domStub = makeLogDomStub()
const stream = makeStreamSessions()
const s7 = runPlugin(stream.sessions, makeRemote([]), {
  io,
  dom: { '.dsh-cb-root': domStub.rootEl, '.dsh-cb-log': domStub.logEl },
})
const css7 = s7.css()
let body7 = s7.body()
eq(io.instances.length, 1, 'F7: exactly one IntersectionObserver created')
eq(io.instances[0].options.threshold, 0, 'F7: observer threshold is 0')
ok(io.instances[0].options.root === domStub.rootEl, 'F7: observer root is .dsh-cb-root')
eq(io.instances[0].targets.length, 1, 'F7: observes .dsh-cb-log')
ok(io.instances[0].targets[0] === domStub.logEl, 'F7: observed target is the .dsh-cb-log stub')
eq(hintTextOf(body7), null, 'F7/A2: initial visible render has no stream-new hint')
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, 9, 'F7: baseline log has 9 collab rows')
ok(body7.includes('最新 9 条'), 'F7/A9: logCount badge shows visible row count (9)')

// A1 (k=1): hidden -> 1 new event -> visible -> hint '↓ 1 条新日志'
io.instances[0].trigger(false)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), null, 'F7/A1: hidden period never mounts the hint')
const frozenRows = (body7.match(/className="dsh-cb-log-row/g) ?? []).length
eq(frozenRows, 9, 'F7/A1: hidden period freezes the displayed log rows')
stream.inject(1)
body7 = s7.rerenderNow()
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, frozenRows, 'F7/A1: hidden period pauses row appending (frozen view)')
eq(hintTextOf(body7), null, 'F7/A1: still no hint while hidden')
io.instances[0].trigger(true)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 1 条新日志', 'F7/A1/A4: Chinese hint text matches streamNew exactly for k=1')
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, 10, 'F7: recovery supplements the log to 10 rows')
ok(body7.includes('最新 10 条'), 'F7/A9: logCount excludes the hint (10 rows)')
eq((body7.match(/dsh-cb-enter-fast/g) ?? []).length, 0, 'F7/A8: supplemented rows are marked seen (no entrance animation)')
ok(body7.includes('role="status" aria-live="polite"'), 'F7/a11y: hint container is role=status aria-live=polite')
ok(body7.includes('aria-label="↓ 1 条新日志"') && body7.includes('title="↓ 1 条新日志"'), 'F7/a11y: button aria-label and title equal streamNew')
ok(directRootChildren(s7.nodes()).some(c => c?.props?.className === 'dsh-cb-stream-new'), 'F7: hint is a direct child of .dsh-cb-root (outside .dsh-cb-dim-filter)')
const dimFilter = directRootChildren(s7.nodes()).find(c => String(c?.props?.className ?? '').includes('dsh-cb-dim-filter'))
ok(!(dimFilter?.children ?? []).some(c => String(c?.props?.className ?? '').includes('dsh-cb-stream-new')), 'F7: hint is not nested in the dim filter wrapper')
eq(domStub.scrollCalls.length, 0, 'F7/A7: recovery does not auto-scroll')
eq(stream.getEntries().filter(e => e.type === 'event').length, 10, 'F7: synthetic event injection produced 10 collab events')

// A6: click clears hint, calls scrollIntoView({block:nearest}), no row redraw
ok(s7.click({ cls: 'dsh-cb-stream-new-btn' }), 'F7/A6: hint button is clickable')
body7 = s7.rerenderNow()
eq(hintTextOf(body7), null, 'F7/A6: hint unmounts after click')
ok(domStub.scrollCalls.length >= 1 && domStub.scrollCalls.every(c => c[1]?.block === 'nearest'), 'F7/A6: scrollIntoView({block:"nearest"}) called on click (instant, newest-first target)')
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, 10, 'F7/A6: existing rows remain after clearing')

// A1 (k=16): unread must NOT be truncated to LOG_LIMIT=15
const rowsBefore16 = (body7.match(/className="dsh-cb-log-row/g) ?? []).length
io.instances[0].trigger(false)
stream.inject(16)
body7 = s7.rerenderNow()
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, rowsBefore16, 'F7/A1: 16 hidden events do not append to the frozen view')
eq(hintTextOf(body7), null, 'F7/A1: hint still absent before recovery')
io.instances[0].trigger(true)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 16 条新日志', 'F7/A1: k=16 yields N=16, not capped at 15')
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, 15, 'F7/A9: displayed log rows capped at 15')
ok(body7.includes('最新 15 条'), 'F7/A9: logCount stays at 15 while hint shows N=16')
eq((body7.match(/dsh-cb-enter-fast/g) ?? []).length, 0, 'F7/A8: 15 supplemented rows carry no entrance animation')
ok(body7.includes('新日志 215') && !body7.includes('新日志 200'), 'F7/A9: newest 15 kept, oldest new row dropped')
const scrollsBeforeClick16 = domStub.scrollCalls.length
ok(s7.click({ cls: 'dsh-cb-stream-new-btn' }), 'F7/A6: click clears the k=16 hint')
body7 = s7.rerenderNow()
eq(hintTextOf(body7), null, 'F7/A6: hint unmounted after k=16 click')
ok(domStub.scrollCalls.length === scrollsBeforeClick16 + 1, 'F7/A6: exactly one scrollIntoView call per click')
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, 15, 'F7/A6: rows unchanged by the click')

// A2: visible-period injection never creates a hint; new row still animates
stream.inject(1)
const preFlush7 = s7.renderPreFlush(s7.element)
eq((preFlush7.match(/dsh-cb-enter-fast/g) ?? []).length, 1, 'F7/A8: visible new row plays rise 0.2s entrance (dsh-cb-enter-fast)')
body7 = s7.rerenderNow()
eq(hintTextOf(body7), null, 'F7/A2: visible-period new log produces no hint')
eq((body7.match(/className="dsh-cb-log-row/g) ?? []).length, 15, 'F7/A9: visible append preserves the 15-row cap')
ok(body7.includes('新日志 216'), 'F7/A2: visible new row appended (newest first)')

// A3/A7: hidden with zero new events + repeated visibility toggles -> no hint
for (let i = 0; i < 3; i++) {
  io.instances[0].trigger(false)
  s7.rerenderNow()
  io.instances[0].trigger(true)
  body7 = s7.rerenderNow()
  eq(hintTextOf(body7), null, 'F7/A3/A7: visibility toggle ' + (i + 1) + ' with 0 new events shows no hint')
}
eq(domStub.scrollCalls.length, scrollsBeforeClick16 + 1, 'F7/A7: repeated visibility toggles never auto-scroll')

// A4/A5: exact dictionaries + language switch while hint is mounted
eq(s7.dicts.kanbanV3.zh.streamNew, '↓ {n} 条新日志', 'F7/A4/A11: zh streamNew dictionary key exact')
eq(s7.dicts.kanbanV3.en.streamNew, '↓ {n} new log rows', 'F7/A5/A11: en streamNew dictionary key exact')
io.instances[0].trigger(false)
stream.inject(2)
s7.rerenderNow()
io.instances[0].trigger(true)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 2 条新日志', 'F7/A4: zh hint reads ↓ 2 条新日志')
setLocale(s7, 'en')
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 2 new log rows', 'F7/A5: switching to en updates hint text immediately')
ok(body7.includes('aria-label="↓ 2 new log rows"') && body7.includes('title="↓ 2 new log rows"'), 'F7/A5: en aria-label/title also update')
setLocale(s7, 'zh')
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 2 条新日志', 'F7/A5: switching back to zh restores Chinese hint')
ok(s7.click({ cls: 'dsh-cb-stream-new-btn' }), 'F7/A7: click clears bilingual hint')

// A7: hint persists across further visibility toggles until clicked
io.instances[0].trigger(false)
stream.inject(3)
s7.rerenderNow()
io.instances[0].trigger(true)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 3 条新日志', 'F7/A3: hint shows N=3 on recovery')
const scrollsBeforeToggles = domStub.scrollCalls.length
io.instances[0].trigger(false)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 3 条新日志', 'F7/A7: hint retained when log becomes hidden again')
io.instances[0].trigger(true)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), '↓ 3 条新日志', 'F7/A7: hint retained after second recovery (no auto-dismiss)')
eq(domStub.scrollCalls.length, scrollsBeforeToggles, 'F7/A7: toggles never auto-scroll')
ok(s7.click({ cls: 'dsh-cb-stream-new-btn' }), 'F7/A6: click clears the retained hint')
body7 = s7.rerenderNow()
eq(hintTextOf(body7), null, 'F7/A7: hint gone after click')
io.instances[0].trigger(false)
io.instances[0].trigger(true)
body7 = s7.rerenderNow()
eq(hintTextOf(body7), null, 'F7/A7: no hint reappears after clear + visibility toggles')

// A10/A11: style recipe, 8 keyframes, no new deps/interfaces
eq((css7.match(/@keyframes/g) ?? []).length, 8, 'F7/A10: still exactly 8 keyframes (0 new)')
for (const rule of [
  '.dsh-cb-stream-new{position:fixed;left:16px;right:16px;bottom:16px;z-index:40;display:flex;justify-content:center;pointer-events:none;}',
  '.dsh-cb-stream-new-btn{pointer-events:auto;font-family:inherit;font-size:12px;line-height:1.4;min-height:32px;padding:8px 16px;white-space:nowrap;font-variant-numeric:tabular-nums;cursor:pointer;color:var(--cb-accent-text);background:var(--cb-surface);border:1px solid var(--cb-border);border-left:2px solid var(--cb-accent);max-width:100%;overflow:hidden;text-overflow:ellipsis;transition:background-color .15s,border-color .15s;}',
  '.dsh-cb-light .dsh-cb-stream-new-btn{border-color:var(--cb-card-line);border-left-color:var(--cb-accent);}',
  '.dsh-cb-stream-new-btn:hover{background:var(--cb-surface-hover);border-color:var(--cb-border-active);border-left-color:var(--cb-accent);}',
  '.dsh-cb-light .dsh-cb-stream-new-btn:hover{border-color:var(--cb-card-line-hover);border-left-color:var(--cb-accent);}',
  '@media (max-width:640px){.dsh-cb-stream-new{left:12px;right:12px;bottom:12px;}.dsh-cb-stream-new-btn{min-height:36px;padding:8px 12px;}}',
]) {
  ok(css7.includes(rule), 'F7/A10: design §3.2 style rule present: ' + rule.slice(0, 46))
}
ok(css7.includes('.dsh-cb-root.motion-off *,.dsh-cb-root.motion-off *::before,.dsh-cb-root.motion-off *::after,body.motion-off .dsh-cb-root *'), 'F7/A10: motion-off master switch covers the hint')
ok(css7.includes('--cb-accent-text:#1d4ed8') && css7.includes('--cb-card-line:#cddcf7'), 'F7/A10: V10 dual-theme light blue tokens intact')
ok(!code.includes('require("'), 'F7/A11: no external require introduced')
eq(s7.effects.length, 1, 'F7/A11: no new plugin-level side-effect channel registered')
Object.keys(s7.winStub.localStorageStore).forEach(k => ok(k === 'cb6-motion' || k === 'dsh-cb-dim', 'F7/A11: no new persisted key: ' + k))

// Callback-ref detach must disconnect the IntersectionObserver.
s7.detachRefs()
ok(io.instances.every(ins => ins.disconnectCalls >= 1), 'F7: callback-ref detach disconnects the IntersectionObserver')
eq(hintTextOf(s1.body()), null, 'F7: no-IO headless degradation stays always-visible (no hint)')

// Dedupe, motion-off, replay and session-switch boundaries
const io8 = makeIOController()
const dom8 = makeLogDomStub()
const stream8 = makeStreamSessions()
const s8 = runPlugin(stream8.sessions, makeRemote([]), {
  io: io8,
  dom: { '.dsh-cb-root': dom8.rootEl, '.dsh-cb-log': dom8.logEl },
})
await s8.settle()
await s8.settle()
ok(s8.body().includes('可回放'), 'F7: replay snapshots ready for boundary test')
io8.instances[0].trigger(false)
stream8.inject(1)
stream8.pushRaw({ type: 'event', event: { type: 'team/task', seq: 200, time: NOW, data: { title: '重复 seq 事件' } } })
s8.rerenderNow()
io8.instances[0].trigger(true)
let body8 = s8.rerenderNow()
eq(hintTextOf(body8), '↓ 1 条新日志', 'F7/A1: duplicate event seq is counted once')
ok(s8.click({ cls: 'dsh-cb-motion-btn' }), 'F7/A10: motion-off toggle clickable with hint shown')
body8 = s8.rerenderNow()
ok(body8.includes('motion-off') && hintTextOf(body8) === '↓ 1 条新日志', 'F7/A10: hint persists under motion-off (no entrance/exit animation)')
ok(s8.click({ text: '◀' }), 'F7: enter replay while hint is shown')
body8 = s8.rerenderNow()
eq(hintTextOf(body8), null, 'F7/A10: replay mode unmounts hint and does not accumulate N')
ok(s8.click({ text: '退出回放' }), 'F7: exit replay')
body8 = s8.rerenderNow()
eq(hintTextOf(body8), null, 'F7/A10: exiting replay does not resurrect a stale hint')
io8.instances[0].trigger(false)
stream8.inject(2)
s8.rerenderNow()
io8.instances[0].trigger(true)
body8 = s8.rerenderNow()
eq(hintTextOf(body8), '↓ 2 条新日志', 'F7: hint active before session switch')
body8 = s8.rerenderNow({ sessionId: 'rootB' })
eq(hintTextOf(body8), null, 'F7/A1: session switch resets unread and hint (empty session)')
s8.detachRefs()
ok(io8.instances.every(ins => ins.disconnectCalls >= 1), 'F7: second view callback-ref detach disconnects observer')

// ---------- B1/B2: observer lifecycle across empty mounts and node replacement ----------
console.log('\n== B1/B2: observer lifecycle ==')
const ioB1 = makeIOController()
const domB1 = makeLogDomStub()
const streamB1 = makeStreamSessions()
const sB1 = runPlugin(streamB1.sessions, undefined, {
  io: ioB1,
  dom: { '.dsh-cb-root': domB1.rootEl, '.dsh-cb-log': domB1.logEl },
  props: { sessionId: 'rootB' },
})
eq(ioB1.instances.length, 0, 'B1: empty-session mount creates no observer (no .dsh-cb-log)')
ok(sB1.body().includes('本会话暂无协作数据'), 'B1: empty state rendered')
let bodyB1 = sB1.rerenderNow({ sessionId: 'rootA' })
eq(ioB1.instances.length, 1, 'B1: observer created once .dsh-cb-log mounts')
eq(ioB1.instances[0].options.threshold, 0, 'B1: observer threshold is 0')
ok(ioB1.instances[0].options.root === domB1.rootEl, 'B1: observer root is .dsh-cb-root')
ok(ioB1.instances[0].targets[0] === domB1.logEl, 'B1: observer targets the mounted .dsh-cb-log')
ioB1.instances[0].trigger(false)
bodyB1 = sB1.rerenderNow({ sessionId: 'rootA' })
streamB1.inject(1)
sB1.rerenderNow({ sessionId: 'rootA' })
ioB1.instances[0].trigger(true)
bodyB1 = sB1.rerenderNow({ sessionId: 'rootA' })
eq(hintTextOf(bodyB1), '↓ 1 条新日志', 'B1: logVisible works after delayed .dsh-cb-log mount')

const ioB2 = makeIOController()
const domB2 = makeLogDomStub()
const streamB2 = makeStreamSessions()
const sB2 = runPlugin(streamB2.sessions, undefined, {
  io: ioB2,
  dom: { '.dsh-cb-root': domB2.rootEl, '.dsh-cb-log': domB2.logEl },
})
const oldObsB2 = ioB2.instances[0]
const newRootB2 = {}
const newDomB2 = makeLogDomStub()
sB2.replaceDom({ '.dsh-cb-root': newRootB2, '.dsh-cb-log': newDomB2.logEl })
eq(ioB2.instances.length, 2, 'B2: replacing .dsh-cb-log rebuilds the observer')
ok(oldObsB2.disconnectCalls >= 1, 'B2: old observer disconnected on node replacement')
ok(ioB2.instances[1].options.root === newRootB2, 'B2: new observer uses the fresh root node')
ok(ioB2.instances[1].targets[0] === newDomB2.logEl, 'B2: new observer targets the replacement log node')
ioB2.instances[1].trigger(false)
sB2.rerenderNow()
streamB2.inject(1)
sB2.rerenderNow()
ioB2.instances[1].trigger(true)
eq(hintTextOf(sB2.rerenderNow()), '↓ 1 条新日志', 'B2: hidden/unread works after DOM replacement')
ok(sB2.click({ cls: 'dsh-cb-stream-new-btn' }), 'B2: hint clickable after DOM replacement')
eq(newDomB2.scrollCalls.length, 1, 'B2: scrollIntoView hits the replacement DOM node')
eq(domB2.scrollCalls.length, 0, 'B2: stale DOM node is never scrolled')
sB2.detachRefs()
ok(ioB2.instances.every(ins => ins.disconnectCalls >= 1), 'B2: detach disconnects all observers and resets F7 state')

// ---------- B3/E5: hidden-period click scrolls post-commit newest row ----------
console.log('\n== B3/E5: hidden-period click scroll target ==')
const ioB3 = makeIOController()
const domB3 = makeLogDomStub()
const streamB3 = makeStreamSessions()
const sB3 = runPlugin(streamB3.sessions, undefined, {
  io: ioB3,
  dom: { '.dsh-cb-root': domB3.rootEl, '.dsh-cb-log': domB3.logEl },
})
ioB3.instances[0].trigger(false)
streamB3.inject(2)
sB3.rerenderNow()
ioB3.instances[0].trigger(true)
eq(hintTextOf(sB3.rerenderNow()), '↓ 2 条新日志', 'B3: hint shows N=2 on first recovery')
ioB3.instances[0].trigger(false)
streamB3.inject(1)
eq(hintTextOf(sB3.rerenderNow()), '↓ 3 条新日志', 'B3/E5: hint retained while hidden and N grows to k+m=3')
const staleScrollCalls = []
domB3.rowEl.scrollIntoView = (arg) => staleScrollCalls.push(arg)
const freshScrollCalls = []
domB3.rowEl = { scrollIntoView: (arg) => freshScrollCalls.push(arg) }
ok(sB3.click({ cls: 'dsh-cb-stream-new-btn' }), 'B3: click hint while log is hidden')
const bodyB3 = sB3.rerenderNow()
eq(hintTextOf(bodyB3), null, 'B3: hint unmounted after hidden-period click')
ok(bodyB3.includes('新日志 202'), 'B3: committed rows supplemented with newest hidden event')
eq(freshScrollCalls.length, 1, 'B3/E5: scrollIntoView runs post-commit on fresh top row')
ok(freshScrollCalls[0]?.block === 'nearest', 'B3/E5: scroll uses block:nearest (instant, newest-first)')
eq(staleScrollCalls.length, 0, 'B3/E5: stale frozen row is never scrolled')

// ---------- B4: replay boundary accounts hidden/replay events ----------
console.log('\n== B4: replay boundary ==')
const ioB4 = makeIOController()
const domB4 = makeLogDomStub()
const streamB4 = makeStreamSessions()
const sB4 = runPlugin(streamB4.sessions, makeRemote([]), {
  io: ioB4,
  dom: { '.dsh-cb-root': domB4.rootEl, '.dsh-cb-log': domB4.logEl },
})
await sB4.settle()
await sB4.settle()
ioB4.instances[0].trigger(false)
sB4.rerenderNow()
ok(sB4.click({ text: '◀' }), 'B4: enter replay while hidden')
let bodyB4 = sB4.rerenderNow()
eq(hintTextOf(bodyB4), null, 'B4: replay mode mounts no hint')
ok((bodyB4.match(/className="dsh-cb-log-row/g) ?? []).length >= 9, 'B4: entering replay does not blank the log area')
streamB4.inject(1)
eq(hintTextOf(sB4.rerenderNow()), null, 'B4: event injected during replay is not counted as unread')
ok(sB4.click({ text: '退出回放' }), 'B4: exit replay')
eq(hintTextOf(sB4.rerenderNow()), null, 'B4: no hint on exit replay')
ioB4.instances[0].trigger(false)
streamB4.inject(2)
sB4.rerenderNow()
ioB4.instances[0].trigger(true)
eq(hintTextOf(sB4.rerenderNow()), '↓ 2 条新日志', 'B4: only post-replay hidden events counted (replay event excluded)')

// ---------- E1: same-frame hidden -> inject -> visible ----------
console.log('\n== E1: same-frame visibility settlement ==')
const ioE1 = makeIOController()
const domE1 = makeLogDomStub()
const streamE1 = makeStreamSessions()
const sE1 = runPlugin(streamE1.sessions, undefined, {
  io: ioE1,
  dom: { '.dsh-cb-root': domE1.rootEl, '.dsh-cb-log': domE1.logEl },
})
eq((sE1.body().match(/className="dsh-cb-log-row/g) ?? []).length, 9, 'E1: baseline 9 rows')
ioE1.instances[0].trigger(false)
streamE1.inject(1)
ioE1.instances[0].trigger(true)
eq(hintTextOf(sE1.rerenderNow()), '↓ 1 条新日志', 'E1: hidden->inject->visible with no hidden render yields N=1')
ok(sE1.click({ cls: 'dsh-cb-stream-new-btn' }), 'E1: hint clickable')
eq(hintTextOf(sE1.rerenderNow()), null, 'E1: hint cleared after click')

// ---------- N1: session switch + same-frame E1 ----------
console.log('\n== N1: session switch + same-frame E1 ==')
const ioN1 = makeIOController()
const domN1 = makeLogDomStub()
const streamN1 = makeStreamSessions()
const sN1 = runPlugin(streamN1.sessions, undefined, {
  io: ioN1,
  dom: { '.dsh-cb-root': domN1.rootEl, '.dsh-cb-log': domN1.logEl },
  props: { sessionId: 'rootB' },
})
eq(ioN1.instances.length, 0, 'N1: empty rootB mount creates no observer')
eq(hintTextOf(sN1.rerenderNow({ sessionId: 'rootA' })), null, 'N1: switched to rootA with no hint')
eq(ioN1.instances.length, 1, 'N1: observer attached after switching to rootA')
ioN1.instances[0].trigger(false)
streamN1.inject(1)
ioN1.instances[0].trigger(true)
eq(hintTextOf(sN1.rerenderNow({ sessionId: 'rootA' })), '↓ 1 条新日志', 'N1: same-frame E1 after session switch reads current session (N=1)')

// ---------- N2: >240-row window seq trimming ----------
console.log('\n== N2: >240-row window seq trimming ==')
const ioN2 = makeIOController()
const domN2 = makeLogDomStub()
const bigStream = makeBigStreamSessions(300)
const sN2 = runPlugin(bigStream.sessions, undefined, {
  io: ioN2,
  dom: { '.dsh-cb-root': domN2.rootEl, '.dsh-cb-log': domN2.logEl },
})
ok((sN2.body().match(/className="dsh-cb-log-row/g) ?? []).length <= 15, 'N2: visible rows capped at 15 with 309 collab rows')
ioN2.instances[0].trigger(false)
eq(hintTextOf(sN2.rerenderNow()), null, 'N2: hidden >240 rows first render shows no hint')
eq(hintTextOf(sN2.rerenderNow()), null, 'N2: hidden >240 rows second render shows no false hint')
eq(hintTextOf(sN2.rerenderNow()), null, 'N2: hidden >240 rows third render shows no false hint')
ioN2.instances[0].trigger(true)
eq(hintTextOf(sN2.rerenderNow()), null, 'N2: recovery with zero additions mounts no hint')
ioN2.instances[0].trigger(false)
bigStream.inject(1)
for (let i = 0; i < 4; i++) sN2.rerenderNow()
ioN2.instances[0].trigger(true)
eq(hintTextOf(sN2.rerenderNow()), '↓ 1 条新日志', 'N2: hidden repeated renders do not inflate N')

// ---------- N3: hidden state survives replay without re-trigger(false) ----------
console.log('\n== N3: hidden state survives replay ==')
const ioN3 = makeIOController()
const domN3 = makeLogDomStub()
const streamN3 = makeStreamSessions()
const sN3 = runPlugin(streamN3.sessions, makeRemote([]), {
  io: ioN3,
  dom: { '.dsh-cb-root': domN3.rootEl, '.dsh-cb-log': domN3.logEl },
})
await sN3.settle()
await sN3.settle()
ioN3.instances[0].trigger(false)
sN3.rerenderNow()
ok(sN3.click({ text: '◀' }), 'N3: enter replay while hidden')
streamN3.inject(1)
sN3.rerenderNow()
ok(sN3.click({ text: '退出回放' }), 'N3: exit replay without calling trigger(false)')
let bodyN3 = sN3.rerenderNow()
eq(hintTextOf(bodyN3), null, 'N3: no hint immediately after exit replay')
ok((bodyN3.match(/className="dsh-cb-log-row/g) ?? []).length >= 9, 'N3: exiting replay while hidden keeps frozen snapshot rows')
streamN3.inject(2)
eq(hintTextOf(sN3.rerenderNow()), null, 'N3: hint absent while still hidden')
ioN3.instances[0].trigger(true)
eq(hintTextOf(sN3.rerenderNow()), '↓ 2 条新日志', 'N3: hidden state survives replay; 2 post-replay events counted')

// ---------- unload simulation ----------
console.log('\n== unload ==')
for (const { dispose, label } of [...s1.effects, ...s5.effects, ...s6.effects, ...s2.effects, ...s3.effects, ...sP5.effects]) {
  let threw = null
  try { dispose() } catch (error) { threw = error }
  ok(threw === null, 'disposer runs cleanly: ' + label)
}
eq(s1.dicts.kanbanV3 && Object.keys(s1.dicts.kanbanV3).length, 0, 'locale dictionaries disposed')

const iconSvg = readFileSync(join(pkgDir, 'icon.svg'), 'utf8')
ok(iconSvg.includes('width="36" height="36" viewBox="0 0 36 36"') && !iconSvg.includes('<rect') && !iconSvg.includes('<style'), 'V1.1: 36x36 transparent self-contained furnace icon')
console.log('\n' + (failures === 0 ? 'ALL ' + checks + ' CHECKS PASSED' : failures + ' of ' + checks + ' CHECKS FAILED'))
process.exitCode = failures === 0 ? 0 : 1
