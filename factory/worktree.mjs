#!/usr/bin/env node
/**
 * 软件工厂 worktree 隔离助手 —— 每个任务在独立 git worktree 里干活，完成后合并回仓库。
 * 仅支持工作区下已存在的 git 子仓库（如 zyzt-ui-new、zyzt-web 等）。
 *
 * 用法：
 *   node factory/worktree.mjs list <repo>
 *   node factory/worktree.mjs create <repo> <taskId>   → factory/worktrees/<repo>-<taskId>，分支 factory/<taskId>
 *   node factory/worktree.mjs merge <repo> <taskId>    → 在工作区仓库当前分支上 merge factory/<taskId>
 *   node factory/worktree.mjs remove <repo> <taskId> [--delete-branch]
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const WT_ROOT = path.join(HERE, 'worktrees')

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}
function repoDir(repo) {
  const dir = path.join(ROOT, repo)
  if (!fs.existsSync(path.join(dir, '.git'))) { console.error('not a git repo: ' + repo); process.exit(2) }
  return dir
}
function wtPath(repo, taskId) { return path.join(WT_ROOT, repo + '-' + taskId) }
function branchOf(taskId) { return 'factory/' + taskId }

const [cmd, repo, taskId, ...rest] = process.argv.slice(2)
if (!cmd || !repo) { console.error('usage: list|create|merge|remove <repo> [taskId]'); process.exit(2) }

if (cmd === 'list') {
  console.log(git(repoDir(repo), ['worktree', 'list']))
  process.exit(0)
}
const dir = repoDir(repo)
const task = String(taskId ?? '').replace(/[^A-Za-z0-9._-]/g, '')
if (!task) { console.error('taskId required'); process.exit(2) }
const wt = wtPath(repo, task)
const branch = branchOf(task)

if (cmd === 'create') {
  fs.mkdirSync(WT_ROOT, { recursive: true })
  try { git(dir, ['worktree', 'add', wt, '-b', branch, 'HEAD']) }
  catch (e) { console.error('create failed:', String(e.stderr || e.message).trim()); process.exit(1) }
  console.log('WORKTREE ' + wt)
  console.log('BRANCH ' + branch)
} else if (cmd === 'merge') {
  const cur = git(dir, ['rev-parse', '--abbrev-ref', 'HEAD'])
  console.log('merging ' + branch + ' into ' + cur)
  try { git(dir, ['merge', '--no-ff', branch, '-m', 'factory: merge ' + branch]) }
  catch (e) { console.error('merge failed (resolve conflicts manually):', String(e.stderr || e.message).trim()); process.exit(1) }
  console.log('MERGED ' + branch)
} else if (cmd === 'remove') {
  try { git(dir, ['worktree', 'remove', '--force', wt]) } catch (e) { console.error(String(e.stderr || e.message).trim()); process.exit(1) }
  if (rest.includes('--delete-branch')) {
    try { git(dir, ['branch', '-D', branch]) } catch {}
  }
  console.log('REMOVED ' + wt)
} else {
  console.error('unknown command: ' + cmd); process.exit(2)
}