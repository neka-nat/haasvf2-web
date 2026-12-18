import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const standalone = mode === 'standalone'
  const documents = [
    ['project-license', 'LICENSE'],
    ['trademark-notice', 'TRADEMARKS.md'],
    ['third-party-notices', 'public/third-party.txt'],
  ].map(([id, path]) => {
    const text = readFileSync(path, 'utf8')
    if (/<\/script/i.test(text)) throw new Error('Unsafe script terminator in ' + path)
    return { id, path, text }
  })
  return {
    base: './',
    plugins: [
      react(),
      {
        name: 'license-notices',
        // Plain text in both HTML files, readable even without a network request.
        transformIndexHtml() {
          return documents.map(({ id, text }) => ({
            tag: 'script',
            attrs: { id, type: 'text/plain' },
            children: text,
            injectTo: 'body' as const,
          }))
        },
        generateBundle() {
          if (standalone) return
          for (const { path, text } of documents) {
            if (path.startsWith('public/')) continue
            this.emitFile({
              type: 'asset',
              fileName: path === 'LICENSE' ? 'LICENSE.txt' : path,
              source: text,
            })
          }
        },
      },
    ],
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 750,
      rollupOptions: standalone
        ? {}
        : {
            output: { manualChunks: (id) => (id.includes('node_modules/three/') ? 'three' : undefined) },
          },
    },
  }
})
