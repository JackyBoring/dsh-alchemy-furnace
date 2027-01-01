#!/usr/bin/env node
/**
 * 软件工厂快照落盘脚本 —— 流水线结束时把状态帧写入
 * <workspace>/.kanban/snapshots/<session-id>/<ts>.json（F12 回放/对比读取端从这里读）。
 *
 * 用法：
 *   node factory/snapshot.mjs write --session <sessionId> --file <frame.json>
 *   node factory/snapshot.mjs write --session <sessionId> --stage 4 --agents <agents.json> --tasks <tasks.json>
 *   node factory/snapshot.mjs list --session <sessionId>
 *
 * 帧结构：{ ts, stage, agents:[{id,health,pct}], tasks:[...] }（与看板 F12 读取端一致）
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const SNAP_ROOT = path.join(ROOT, '.kanban', 'snapshots')

const argv = process.argv.slice(2)
const cmd = argv[0]
const get = name => { const i = argv.indexOf(name); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : undefined }

const session = get('--session')
if (!session) { console.error('--session required'); process.exit(2) }
const dir = path.join(SNAP_ROOT, String(session).replace(/[^A-Za-z0-9._-]/g, ''))

if (cmd === 'list') {
  if (!fs.existsSync(dir)) { console.log('No snapshots at ' + dir); process.exit(0) }
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.json')).sort()) console.log(f)
  process.exit(0)
}

if (cmd === 'write') {
  fs.mkdirSync(dir, { recursive: true })
  let frame
  const file = get('--file')
  if (file) {
    frame = JSON.parse(fs.readFileSync(file, 'utf8'))
  } else {
    const readJson = name => { const f = get(name); return f ? JSON.parse(fs.readFileSync(f, 'utf8')) : undefined }
    frame = { ts: Date.now(), stage: Number(get('--stage') ?? 0), agents: readJson('--agents') ?? [], tasks: readJson('--tasks') ?? [] }
  }
  if (!Array.isArray(frame)) frame = [frame]
  const ts = Date.now()
  frame = frame.map(f => ({ ts: f.ts ?? ts, stage: f.stage ?? 0, agents: Array.isArray(f.agents) ? f.agents : [], tasks: Array.isArray(f.tasks) ? f.tasks : [] }))
  const out = path.join(dir, ts + '.json')
  fs.writeFileSync(out, JSON.stringify(frame, null, 1) + '\n')
  console.log('SNAPSHOT ' + out + ' (' + frame.length + ' frame)')
  process.exit(0)
}

console.error('usage: write --session <id> ... | list --session <id>'); process.exit(2)