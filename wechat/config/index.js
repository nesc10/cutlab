const { readFileSync } = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../..')
const shared = path.join(root, 'src')
// The native slider takes its colour as an attribute, so the theme colour is read from the styles.
const [, green] = readFileSync(path.join(shared, 'style.css'), 'utf8').match(/--green:\s*(#\w+)/)
const local = (name) => path.join(__dirname, '../src', name)
// The shared source is compiled as it is. Only these modules differ from the website.
const replacements = [
  [/^\.\/platform\.ts$/, 'platform.ts'],
  [/^\.\/surface\.ts$/, 'surface.ts'],
  [/^react\/jsx-(dev-)?runtime$/, 'elements.jsx'],
]

module.exports = {
  projectName: 'cutlab',
  designWidth: 375,
  deviceRatio: { 375: 2 },
  sourceRoot: 'src',
  outputRoot: '../dist-wechat',
  framework: 'react',
  defineConstants: {
    THEME_GREEN: JSON.stringify(green),
    // Ad unit ids from the WeChat console. Each placement stays disabled while its id is empty.
    BANNER_UNIT: JSON.stringify(process.env.BANNER_UNIT ?? ''),
    TEMPLATE_UNIT: JSON.stringify(process.env.TEMPLATE_UNIT ?? ''),
    INTERSTITIAL_UNIT: JSON.stringify(process.env.INTERSTITIAL_UNIT ?? ''),
    REWARDED_UNIT: JSON.stringify(process.env.REWARDED_UNIT ?? ''),
  },
  compiler: { type: 'webpack5', prebundle: { enable: false } },
  cache: { enable: false },
  logger: { quiet: false, stats: false },
  copy: {
    patterns: [
      { from: '../public/produce', to: '../dist-wechat/produce' },
      { from: 'textures', to: '../dist-wechat/textures' },
      { from: '../public/THIRD_PARTY_LICENSES.txt', to: '../dist-wechat/licenses.txt' },
    ],
  },
  mini: {
    compile: { include: [shared, path.join(root, '.engine'), path.join(root, 'node_modules')] },
    postcss: { pxtransform: { enable: false } },
    webpackChain(chain, webpack) {
      chain.resolve.alias
        .set('react', path.resolve(__dirname, '../node_modules/react'))
        .set('@tarojs', path.resolve(__dirname, '../node_modules/@tarojs'))
      chain.merge({ module: { parser: { javascript: { dynamicImportMode: 'eager' } } } })
      chain.plugin('hosts').use(webpack.NormalModuleReplacementPlugin, [
        /./,
        (resource) => {
          if (resource.context.startsWith(shared))
            for (const [request, file] of replacements)
              if (request.test(resource.request)) resource.request = local(file)
          if (resource.context.includes('lucide-react') && resource.request.endsWith('/Icon.mjs'))
            resource.request = local('icon.jsx')
        },
      ])
      chain
        .plugin('globals')
        .use(webpack.ProvidePlugin, [
          Object.fromEntries(
            ['performance', 'AbortController', 'requestAnimationFrame', 'cancelAnimationFrame'].map(
              (name) => [name, [local('globals.ts'), name]],
            ),
          ),
        ])
    },
  },
}
