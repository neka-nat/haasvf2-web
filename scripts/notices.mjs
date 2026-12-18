import { readFile, writeFile } from 'node:fs/promises'
const paths = [
  'three',
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  '@fontsource-variable/roboto-condensed',
]
const notices = await Promise.all(
  paths.map(async (name) => {
    const root = 'node_modules/' + name + '/'
    const { version } = JSON.parse(await readFile(root + 'package.json', 'utf8'))
    return [name + ' ' + version, await readFile(root + 'LICENSE', 'utf8')].join('\n\n')
  }),
)

// These sources ship inside three.js, not as separate npm dependencies.
const extra = await readFile('licenses/three-additional.txt', 'utf8')
const earcut = await readFile('node_modules/three/src/extras/lib/earcut.js', 'utf8')
const version = earcut.match(/mapbox\/earcut version ([\d.]+)/)?.[1]
if (!version || !extra.includes('Earcut ' + version + ' ')) {
  throw new Error('Review licenses/three-additional.txt against the installed Three.js sources')
}
notices.push(extra)

// Include notices for the preload and runtime helpers present in built bundles.
const vite = await readFile('node_modules/vite/LICENSE.md', 'utf8')
notices.push(
  vite.split('# Licenses of bundled dependencies')[0].trimEnd(),
  'Rolldown runtime\n\n' + (await readFile('node_modules/rolldown/LICENSE', 'utf8')),
  'Rolldown third-party notices\n\n' + (await readFile('node_modules/rolldown/THIRD-PARTY-LICENSE', 'utf8')),
)
await writeFile(
  'public/third-party.txt',
  notices.join('\n\n------------------------------------------------------------\n\n'),
)
