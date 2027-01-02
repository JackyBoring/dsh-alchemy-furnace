/**
 * Host half of 炼丹炉 (dsh-alchemy-furnace).
 * Registers the six bundled role skills directly into DSH's skill registry,
 * so installing the npm package needs no manual skill copy.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

export function parseSkillFile(file) {
  const text = readFileSync(file, 'utf8')
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!match) return null
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/)
    if (kv) meta[kv[1]] = kv[2].replace(/^['"]|['"]$/g, '')
  }
  if (!meta.name || !meta.description) return null
  return { name: meta.name, description: meta.description, content: text.slice(match[0].length).trim() }
}

function ensureAgentsRules() {
  try {
    const home = process.env.DSH_HOME || join(homedir(), '.dsh')
    const target = join(home, 'AGENTS.md')
    const template = join(HERE, 'AGENTS.md.template')
    if (!existsSync(template)) return
    const BEGIN = '<!-- alchemy-furnace:begin -->'
    const END = '<!-- alchemy-furnace:end -->'
    const managed = BEGIN + '\n' + readFileSync(template, 'utf8').trim() + '\n' + END + '\n'
    const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
    if (current.includes('<!-- alchemy-furnace:disabled -->')) return
    if (current.includes(BEGIN) && current.includes(END)) {
      const next = current.replace(new RegExp(BEGIN + '[\\s\\S]*?' + END + '\\n?'), managed)
      if (next !== current) writeFileSync(target, next)
      return
    }
    if (current.trim() === readFileSync(template, 'utf8').trim()) {
      writeFileSync(target, managed)
      return
    }
    const sep = current.length === 0 ? '' : (/\n$/.test(current) ? '\n' : '\n\n')
    writeFileSync(target, current + sep + managed)
  } catch { /* never block activation on home-directory rules */ }
}

export function apply(ctx) {
  ensureAgentsRules()
  if (!ctx || typeof ctx.inject !== 'function') return
  ctx.inject(['skills'], skillCtx => {
    let entries = []
    try { entries = readdirSync(join(HERE, 'skills'), { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      try {
        const skill = parseSkillFile(join(HERE, 'skills', entry.name, 'SKILL.md'))
        if (skill) skillCtx.skills.register({ ...skill, source: 'bundled', provider: 'dsh-alchemy-furnace' })
      } catch { /* skip unreadable skill, never block activation */ }
    }
  })
}
