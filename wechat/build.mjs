// Build the WeChat mini program from the shared source.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress } from 'node:zlib'
import { build } from 'vite'
import { unpackLesson } from '../src/lessonFile.ts'
import { checksum, pack } from '../src/lessonPack.ts'
import { foods } from '../src/produce.ts'

process.env.UV_THREADPOOL_SIZE = String(availableParallelism())
const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const require = createRequire(here('package.json'))
const postcss = require('postcss'),
  selectors = require('postcss-selector-parser')

// WXSS knows components, not HTML tags. Give each tag selector the class set by elements.jsx.
const state = { '[aria-pressed]': 'pressed', '[role]': 'alert' }
const rename = selectors((root) => {
  // Those classes would outrank a tag, so every other condition is repeated to stay stronger.
  root.each((selector) => {
    for (const node of [...selector.nodes])
      if (
        ['class', 'attribute'].includes(node.type) ||
        (node.type === 'pseudo' && !/root|before|after/.test(node.value))
      )
        for (let i = 0; i < 2; i++) node.parent.insertAfter(node, node.clone({ spaces: {} }))
  })
  root.walk((node) => {
    if (node.type === 'universal') node.replaceWith(selectors.tag({ value: 'view' }))
    else if (node.type === 'tag')
      node.replaceWith(
        node.value === 'body'
          ? selectors.tag({ value: 'page' })
          : selectors.className({ value: 'h5-' + node.value }),
      )
    else if (node.type === 'attribute')
      node.replaceWith(selectors.className({ value: state['[' + node.attribute + ']'] }))
    else if (node.value === ':root') node.replaceWith(selectors.tag({ value: 'page' }))
    else if (node.value === ':disabled')
      node.replaceWith(selectors.className({ value: 'disabled' }))
  })
})
const sheet = postcss.parse(readFileSync(here('../src/style.css'), 'utf8'))
sheet.walkAtRules('media', (rule) => {
  if (/hover|prefers-reduced-motion/.test(rule.params)) rule.remove()
})
sheet.walkRules((rule) => {
  if (rule.parent.name === 'keyframes') return
  // Pointer hover, keyboard focus and browser slider parts have no counterpart on a phone.
  const kept = rule.selectors.filter(
    (s) => s !== '*' && !/:hover|:focus|::(-|placeholder)|:active$/.test(s),
  )
  if (!kept.length) rule.remove()
  else rule.selector = rename.processSync(kept.join(', '))
})
sheet.walkDecls((decl) => {
  decl.value = decl.value.replaceAll('dvh', 'vh')
})
const base = readFileSync(here('src/base.css'), 'utf8')
writeFileSync(here('src/app.css'), base + sheet.toString())

const out = here('../dist-wechat')
rmSync(out, { recursive: true, force: true })
execFileSync(here('node_modules/.bin/taro'), ['build', '--type', 'weapp'], {
  cwd: here('.'),
  stdio: ['ignore', 'pipe', 'inherit'],
  env: { ...process.env, NODE_ENV: 'production' },
})

// Every food has a package of its own, downloaded when it is first chosen. The opening lesson is in
// the main package, so the first scene needs no download.
const packages = ['engine', ...foods.map((f) => 'foods/' + f.id)]
for (const root of packages) {
  mkdirSync(out + '/' + root, { recursive: true })
  if (root !== 'engine') writeFileSync(out + '/' + root + '/ready.js', '')
  // The developer tools do not find a package without a page, so each has one that leads back.
  writeFileSync(
    out + '/' + root + '/index.js',
    "Page({ onLoad: function () { wx.reLaunch({ url: '/pages/index/index' }) } })\n",
  )
  writeFileSync(out + '/' + root + '/index.wxml', '<view></view>\n')
  writeFileSync(out + '/' + root + '/index.json', '{}\n')
}
copyFileSync(here('../.engine/manifold.wasm.br'), out + '/engine/manifold.wasm.br')
// Keep the JS bindings with the WASM. Standard lessons need neither file.
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'error',
  build: {
    lib: { entry: here('../.engine/manifold.js'), formats: ['cjs'], fileName: () => 'ready.cjs' },
    outDir: here('../.engine'),
    emptyOutDir: false,
    target: 'es2018',
  },
})
copyFileSync(here('../.engine/ready.cjs'), out + '/engine/ready.js')
const compress = promisify(brotliCompress)
const checksums = {}
await Promise.all(
  foods.map(async (f) => {
    const lessons = {}
    for (const cut of f.cuts) {
      const file = readFileSync(here('../public/lessons/' + f.id + '-' + cut + '.bin'))
      lessons[cut] = await unpackLesson(
        file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
      )
    }
    if (f === foods[0]) {
      const [cut] = f.cuts
      writeFileSync(out + '/opening.br', await compress(pack({ [cut]: lessons[cut] })))
      delete lessons[cut]
    }
    const bytes = pack(lessons)
    checksums[f.id] = checksum(bytes)
    writeFileSync(out + '/foods/' + f.id + '/lessons.br', await compress(bytes))
  }),
)
// The developer tools only follow literal paths.
writeFileSync(
  out + '/packages.js',
  `exports.checksums = ${JSON.stringify(checksums)}\nexports.packages = {\n` +
    packages
      .map((root) => `  '${root}': function () { return require.async('./${root}/ready.js') },\n`)
      .join('') +
    '}\n',
)
// The AppID stays out of the repository. Without the file the build opens as a guest project.
if (existsSync(here('appid.txt'))) {
  const project = JSON.parse(readFileSync(out + '/project.config.json', 'utf8'))
  project.appid = readFileSync(here('appid.txt'), 'utf8').trim()
  writeFileSync(out + '/project.config.json', JSON.stringify(project, null, 2))
}
const app = JSON.parse(readFileSync(out + '/app.json', 'utf8'))
app.subPackages = packages.map((root) => ({ root, pages: ['index'] }))
writeFileSync(out + '/app.json', JSON.stringify(app))

const files = readdirSync(out, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => f.parentPath + '/' + f.name)
for (const file of files.filter((f) => f.endsWith('.js'))) {
  // Webpack's own lookup of the global object is guarded and never reached on these clients.
  const code = readFileSync(file, 'utf8').replaceAll('new Function("return this")', '')
  assert.doesNotMatch(code, /[^.\w]eval\(|new Function\b/, file)
}
// WeChat's own compilers reject templates and styles that its developer tools would reject.
const compilers = here(
  'node_modules/miniprogram-compiler/bin/' +
    (process.platform === 'darwin' ? 'mac' : 'linux') +
    '/',
)
for (const tool of ['wcc', 'wcsc']) chmodSync(compilers + tool, 0o755)
const compile = (tool, args) =>
  execFileSync(compilers + tool, args, { cwd: out, encoding: 'utf8', maxBuffer: 1e8 })
const templates = files.filter((f) => /\.(wxml|wxs)$/.test(f)).map((f) => f.slice(out.length + 1))
mkdirSync(here('../.engine/wechat'), { recursive: true })
writeFileSync(here('../.engine/wechat/view.js'), compile('wcc', ['-d', ...templates]))
writeFileSync(here('../.engine/wechat/style.js'), compile('wcsc', ['-js', 'app.wxss']))
const sizes = { main: 0 }
for (const file of files) {
  const root = packages.find((root) => file.startsWith(out + '/' + root + '/')) ?? 'main'
  sizes[root] = (sizes[root] ?? 0) + statSync(file).size
}
const total = Object.values(sizes).reduce((a, b) => a + b)
const [largest] = Object.entries(sizes).sort((a, b) => b[1] - a[1])
console.log(
  'WeChat:',
  files.length,
  'files,',
  total,
  'bytes, main',
  sizes.main,
  'largest',
  ...largest,
)
assert.ok(largest[1] <= 2 * 1024 ** 2, 'A package may not exceed 2 MB')
assert.ok(total <= 30 * 1024 ** 2, 'All packages may not exceed 30 MB')
