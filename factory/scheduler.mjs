#!/usr/bin/env node
/**
 * 软件工厂调度器 CLI —— 项目级持久 backlog（跨会话存活）。
 *
 * 用法：
 *   node factory/scheduler.mjs tick [--json]     取下一个可执行任务（队列空输出 QUEUE_EMPTY）
 *   node factory/scheduler.mjs list              列出全部任务
 *   node factory/scheduler.mjs add "<title>" [--repo <name>] [--priority <n>] [--depends <id,id>] [--note "<text>"]
 *   node factory/scheduler.mjs start <id>        标记 active，返回 runId
 *   node factory/scheduler.mjs done <id> [--summary "<text>"]
 *   node factory/scheduler.mjs fail <id> [--reason "<text>"]
 *   node factory/scheduler.mjs retry <id>        把 failed/active 打回 pending
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const BACKLOG = path.join(HERE, 'backlog.json')
const HISTORY = path.join(HERE, 'history.jsonl')

function load() {
  if (!fs.existsSync(BACKLOG)) return { version: 1, items: [] }
  return JSON.parse(fs.readFileSync(BACKLOG, 'utf8'))
}
function save(db) {
  db.updatedAt = now()
  fs.writeFileSync(BACKLOG, JSON.stringify(db, null, 2) + '\n')
}
function appendHistory(entry) {
  fs.appendFileSync(HISTORY, JSON.stringify(entry) + '\n')
}
function now() { return new Date().toISOString() }
function nextId(db) {
  const max = db.items.reduce((m, it) => {
    const n = parseInt(String(it.id).replace(/[^0-9]/g, ''), 10)
    return Number.isFinite(n) && n > m ? n : m
  }, 0)
  return 'B-' + String(max + 1).padStart(3, '0')
}
function flag(args, name) {
  const i = args.indexOf(name)
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined
}
function positional(args) {
  const out = []
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) { i++; continue }
    out.push(args[i])
  }
  return out
}

const argv = process.argv.slice(2)
const cmd = argv[0]
const rest = argv.slice(1)
const db = load()

if (cmd === 'tick') {
  const doneIds = new Set(db.items.filter(it => it.status === 'done').map(it => it.id))
  const ready = db.items
    .filter(it => it.status === 'pending' && (it.dependsOn ?? []).every(d => doneIds.has(d)))
    .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100) || String(a.createdAt).localeCompare(String(b.createdAt)))
  if (ready.length === 0) { console.log('QUEUE_EMPTY'); process.exit(0) }
  const item = ready[0]
  if (rest.includes('--json')) console.log(JSON.stringify(item, null, 2))
  else {
    console.log('NEXT_ORDER ' + item.id)
    console.log('title: ' + item.title)
    if (item.repo) console.log('repo: ' + item.repo)
    if (item.note) console.log('note: ' + item.note)
    console.log('priority: ' + (item.priority ?? 100))
  }
  process.exit(0)
}

if (cmd === 'list') {
  if (db.items.length === 0) { console.log('(backlog empty)'); process.exit(0) }
  for (const it of db.items) console.log(it.id + ' | ' + it.status + ' | P' + (it.priority ?? 100) + ' | ' + it.title + (it.repo ? ' | repo=' + it.repo : ''))
  process.exit(0)
}

if (cmd === 'add') {
  const pos = positional(rest)
  const title = pos.join(' ').trim()
  if (!title) { console.error('add needs a title'); process.exit(2) }
  const item = {
    id: nextId(db),
    title,
    repo: flag(rest, '--repo') ?? '',
    priority: Number(flag(rest, '--priority') ?? 100),
    status: 'pending',
    dependsOn: String(flag(rest, '--depends') ?? '').split(',').map(s => s.trim()).filter(Boolean),
    note: flag(rest, '--note') ?? '',
    createdAt: now(),
    updatedAt: now(),
  }
  db.items.push(item)
  save(db)
  console.log('ADDED ' + item.id)
  process.exit(0)
}

const pos = positional(rest)
const id = pos[0]
const item = db.items.find(it => it.id === id)
if (!item) { console.error('unknown item: ' + id); process.exit(2) }

if (cmd === 'start') {
  item.status = 'active'
  item.runId = 'run-' + Date.now().toString(36)
  item.updatedAt = now()
  save(db)
  console.log('STARTED ' + item.id + ' ' + item.runId)
} else if (cmd === 'done') {
  item.status = 'done'
  item.summary = flag(rest, '--summary') ?? ''
  item.completedAt = now()
  item.updatedAt = now()
  save(db)
  appendHistory({ event: 'done', id: item.id, title: item.title, runId: item.runId ?? null, summary: item.summary, at: now() })
  console.log('DONE ' + item.id)
} else if (cmd === 'fail') {
  item.status = 'failed'
  item.reason = flag(rest, '--reason') ?? ''
  item.updatedAt = now()
  save(db)
  appendHistory({ event: 'fail', id: item.id, title: item.title, runId: item.runId ?? null, reason: item.reason, at: now() })
  console.log('FAILED ' + item.id)
} else if (cmd === 'retry') {
  item.status = 'pending'
  item.updatedAt = now()
  save(db)
  console.log('RETRY ' + item.id)
} else {
  console.error('usage: tick | list | add | start | done | fail | retry')
  process.exit(2)
}