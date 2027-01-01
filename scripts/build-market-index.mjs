import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const releases = JSON.parse(readFileSync(join(root, 'releases.json'), 'utf8'))
const icon = 'data:image/svg+xml;base64,' + readFileSync(join(root, 'icon.svg')).toString('base64')

const index = {
  format: 1,
  title: { en: 'Alchemy Furnace', zh: '炼丹炉' },
  description: { en: 'Multi-agent collaboration console for DSH', zh: 'DSH 多 Agent 协作控制台' },
  plugins: [
    {
      name: pkg.name,
      title: '炼丹炉',
      description: pkg.description,
      icon,
      author: 'JackyBoring',
      homepage: 'https://github.com/JackyBoring/dsh-alchemy-furnace#readme',
      repository: { url: 'https://github.com/JackyBoring/dsh-alchemy-furnace' },
      versions: releases.map(r => ({
        version: r.version,
        publishTimestamp: r.publishTimestamp,
        source: { type: 'git', url: 'https://github.com/JackyBoring/dsh-alchemy-furnace.git', commit: r.commit },
        engines: pkg.engines,
      })),
    },
  ],
}

writeFileSync(join(root, 'market-index.json'), JSON.stringify(index, null, 2) + '\n')
console.log('market-index.json written with ' + releases.length + ' versions')
