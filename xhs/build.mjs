// Build the Xiaohongshu package from the shared source, then check it against the container rules:
// https://fe-video-qc.xhscdn.com/fe-platform-file/104101b8323q4m0uaga06277180ac7t8006ptl0e12ek1g
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { build } from 'vite'

const out = resolve('dist-xhs'),
  zip = resolve('release/cutlab-xhs.zip')
await build({
  configFile: false,
  root: 'xhs',
  base: './',
  publicDir: false,
  logLevel: 'warn',
  build: {
    outDir: out,
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
    rolldownOptions: {
      output: {
        format: 'iife',
        codeSplitting: false,
        entryFileNames: 'app.js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
  plugins: [
    {
      name: 'xhs',
      enforce: 'pre',
      resolveId: (id) => (id === './platform.ts' ? resolve('xhs/platform.ts') : undefined),
      transformIndexHtml: {
        order: 'post',
        handler: (html) =>
          html
            .replace('type="module" crossorigin', 'defer')
            .replace('rel="stylesheet" crossorigin', 'rel="stylesheet"'),
      },
    },
  ],
})
cpSync('public/produce', out + '/produce', { recursive: true })
cpSync('public/THIRD_PARTY_LICENSES.txt', out + '/licenses.json')

const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath + '/' + f.name)
const html = readFileSync(out + '/index.html', 'utf8')
assert.match(html, /<script defer src="\.\/app\.js"><\/script>/)
assert.doesNotMatch(html, /<script(?![^>]*src=)|\son\w+=|type="module"|crossorigin/)
const code = readFileSync(out + '/app.js', 'utf8')
for (const banned of [
  /\bfetch\(/,
  /XMLHttpRequest/,
  /\bWebAssembly\b/,
  /new Function\b/,
  /[^.\w]eval\(/,
  /new (Shared)?Worker\(/,
  /window\.open\(/,
  /navigator\.clipboard/,
  /requestFullscreen/,
])
  assert.doesNotMatch(code, banned)
const allowed = '.html .css .js .png .jpg .jpeg .gif .webp .svg .woff .woff2 .json'.split(' ')
assert.deepEqual(
  files.filter((f) => !allowed.includes(extname(f))),
  [],
)
const total = files.reduce((n, f) => n + statSync(f).size, 0)
assert.ok(total <= 30 * 1024 ** 2)

mkdirSync('release', { recursive: true })
rmSync(zip, { force: true })
execFileSync('zip', ['-qrX', zip, '.'], { cwd: out })
const size = statSync(zip).size
assert.ok(size <= 10 * 1024 ** 2)
console.log('Xiaohongshu:', files.length, 'files,', total, 'bytes,', size, 'zipped')
