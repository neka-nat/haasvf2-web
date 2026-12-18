import { build } from 'vite'
import { readFile, mkdir, writeFile } from 'node:fs/promises'

// Share the HTML and notice handling with the web build.
const { output } = await build({
  mode: 'standalone',
  build: {
    write: false,
    assetsInlineLimit: 1024 * 1024,
    modulePreload: false,
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const code = output.filter((entry) => entry.type === 'chunk')
const stylesheet = output.find((entry) => entry.fileName.endsWith('.css'))
const entry = output.find((entry) => entry.fileName === 'index.html')
if (code.length !== 1 || !stylesheet || !entry || output.length !== 3) {
  throw new Error('Unexpected standalone files: ' + output.map((e) => e.fileName))
}
const script = code[0].code.replace(/<\/script/gi, '<\\/script')
const favicon = (await readFile('public/icon.svg')).toString('base64')
const html = entry.source
  .replace('./icon.svg', 'data:image/svg+xml;base64,' + favicon)
  .replace(/<link[^>]*rel="stylesheet"[^>]*>/, () => '<style>' + stylesheet.source + '</style>')
  .replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, () => '<script type="module">' + script + '</script>')
if (
  html.includes('./assets/') ||
  !html.includes('data:font/woff2') ||
  !html.includes('<script type="module">')
) {
  throw new Error('HTML still needs assets or is missing an embedded component')
}
await mkdir('release', { recursive: true })
await writeFile('release/VF-2-Simulator.html', html)
console.log('release/VF-2-Simulator.html · ' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB')
