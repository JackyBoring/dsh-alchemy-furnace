import { readFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(join(root, p), 'utf8')
const pkg = JSON.parse(read('package.json'))
const releases = JSON.parse(read('releases.json'))
const index = JSON.parse(read('market-index.json'))
const state = JSON.parse(read('evolution-state.json'))
let fails = 0
const ok = (cond, label, detail = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + label + (detail ? ' ' + detail : ''))
  if (!cond) fails++
}

console.log('炼丹炉 doctor · ' + pkg.name + ' ' + pkg.version)

// 1. static + deterministic gate
execFileSync(process.execPath, ['--check', join(root, 'client.js')], { stdio: 'ignore' })
ok(true, 'syntax check')
const gate = execFileSync(process.execPath, [join(root, 'tests/render-test.mjs')], { encoding: 'utf8' })
ok(/ALL \d+ CHECKS PASSED/.test(gate), 'render-test gate', gate.trim().split('\n').pop())

// 2. shipped surface (no local paths or secrets)
const roles = ['developer', 'product-manager', 'reflector', 'reviewer', 'tester', 'ui-designer']
const shipped = ['package.json', 'client.js', 'index.js', 'cordis.patch.yml', 'icon.svg', 'locale/en.json', 'locale/zh.json', 'docs/DETAIL.md', 'docs/DETAIL.zh.md', 'README.md', 'CHANGELOG.md', 'AGENTS.md.template', ...roles.map(r => 'skills/' + r + '/SKILL.md')]
const leak = shipped.filter(f => existsSync(join(root, f)) && /\/Users\/|gho_|ghp_|api[_-]?key/.test(read(f)))
ok(leak.length === 0, 'shipped files clean', leak.length ? leak.join(', ') : '')
ok(pkg.files.includes('docs/DETAIL.md') && !pkg.files.includes('docs'), 'package files scoped')

// 3. icon
const icon = read('icon.svg')
ok(icon.includes('width="36" height="36" viewBox="0 0 36 36"') && !icon.includes('<rect') && !icon.includes('<style'), 'icon 36x36 self-contained')

// 4. market index + version consistency
const entry = index.plugins?.[0]
ok(index.format === 1 && entry?.name === pkg.name, 'index names current package', entry?.name)
ok(entry?.versions?.[0]?.version === pkg.version, 'index top version == package version', entry?.versions?.[0]?.version)
ok(entry.versions.every(v => /^[0-9a-f]{40}$/.test(v.source?.commit ?? '')), 'all index commits pinned to 40-hex')
ok(releases.length === entry.versions.length && releases.every(r => entry.versions.some(v => v.version === r.version && v.source.commit === r.commit)), 'releases.json matches index')
ok(read('CHANGELOG.md').includes('## ' + pkg.version), 'changelog has current version')

// 5. anti-bloat red lines (poteto evolution protocol)
const clientLines = read('client.js').split('\n').length
const skillLines = read('.agents/skills/developer/SKILL.md').split('\n').length
ok(clientLines <= state.red_lines['client.js_max_lines'], 'client.js under red line', clientLines + '/' + state.red_lines['client.js_max_lines'])
ok(skillLines <= state.red_lines['SKILL.md_max_lines'], 'developer SKILL.md under red line', skillLines + '/' + state.red_lines['SKILL.md_max_lines'])
ok(existsSync(join(root, 'docs/feature-map.md')), 'feature map present')
const { apply } = await import(join(root, 'index.js'))
const reg = []
const stubCtx = { inject: (names, fn) => fn(stubCtx), skills: { register: s => reg.push(s) } }
apply(stubCtx)
ok(reg.length === 6 && reg.every(s => s.name && s.description && s.content), 'embedded skills auto-register', reg.map(s => s.name).join(', '))
const homeBak = process.env.DSH_HOME
const tmpHome = mkdtempSync(join(tmpdir(), 'af-doctor-'))
process.env.DSH_HOME = tmpHome
const agentsTarget = join(tmpHome, 'AGENTS.md')
writeFileSync(agentsTarget, '# 用户自定义\n保留此行\n')
apply(stubCtx)
const a1 = readFileSync(agentsTarget, 'utf8')
apply(stubCtx)
const a2 = readFileSync(agentsTarget, 'utf8')
if (homeBak === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = homeBak
ok(a1.includes('保留此行') && a1.includes('alchemy-furnace:begin') && a1 === a2, 'AGENTS.md merge preserves user rules and is idempotent')

console.log(fails === 0 ? '\nDOCTOR OK' : '\nDOCTOR FAILED: ' + fails)
process.exitCode = fails === 0 ? 0 : 1
