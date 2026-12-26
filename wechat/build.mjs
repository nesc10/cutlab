// Build the WeChat mini program from the shared source.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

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
const total = files.reduce((n, f) => n + statSync(f).size, 0)
console.log('WeChat:', files.length, 'files,', total, 'bytes')
assert.ok(total <= 2 * 1024 ** 2, 'The main package may not exceed 2 MB')
