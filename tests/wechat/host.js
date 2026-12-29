// A small stand-in for the WeChat client, so the built mini program can run in a browser.
// Templates and styles come from WeChat's own compilers. The logic layer sees no browser globals.
// It cannot show how a phone's WebGL, WebAssembly or native components behave.
const modules = {}
window.define = (path, factory) => (modules[path] = { factory })
function load(path) {
  const module = modules[path]
  if (!module) throw Error('missing module ' + path)
  if (!module.exports) {
    module.exports = {}
    const base = path.split('/').slice(0, -1)
    const require = (request) => {
      const parts = [...base]
      for (const part of request.replace(/\.js$/, '').split('/'))
        if (part === '..') parts.pop()
        else if (part !== '.' && part) parts.push(part)
      return load(parts.join('/') + '.js')
    }
    require.async = async (request) => {
      calls.push(['package', request])
      if (window.offline) throw Error('offline')
      const loaded = require(request)
      downloaded.add(request.replace(/^\.\/|\/ready\.js$/g, ''))
      return loaded
    }
    module.factory(
      require,
      module,
      module.exports,
      language,
      wx,
      host.App,
      host.Page,
      host.Component,
      () => ({}),
      () => host.pages,
      WXWebAssembly,
    )
  }
  return module.exports
}
// Only the language itself is offered as a global object.
const language = {}
for (const name of [
  'Object',
  'Array',
  'Map',
  'Set',
  'WeakMap',
  'WeakSet',
  'Promise',
  'Symbol',
  'Math',
  'JSON',
  'Date',
  'Number',
  'String',
  'Boolean',
  'RegExp',
  'Error',
  'TypeError',
  'Reflect',
  'Proxy',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'console',
])
  language[name] = window[name]

const WXWebAssembly = {
  async instantiate(path, imports) {
    if (typeof path !== 'string' || !/^\/[\w/]+\.wasm(\.br)?$/.test(path))
      throw Error('package path required')
    return WebAssembly.instantiate(await readPackaged(path), imports)
  },
}

const calls = (window.calls = [])
// Stand in for persistent user files across client restarts.
const files = new Promise((resolve, reject) => {
  const open = indexedDB.open('wx-files', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('files')
  open.onsuccess = () => resolve(open.result)
  open.onerror = () => reject(open.error)
})
// Files of a package can be read only after the package was downloaded.
const downloaded = new Set()
async function readPackaged(path) {
  const root = path.match(/^\/(engine|foods\/\w+)\//)?.[1]
  if (root && !downloaded.has(root)) throw Error(root + ' is not downloaded')
  // The test server sends packaged Brotli files decoded.
  const response = await fetch(path)
  if (!response.ok) throw Error('missing file ' + path)
  return response.arrayBuffer()
}
const windowInfo = () => ({
  windowWidth: innerWidth,
  windowHeight: innerHeight,
  screenWidth: innerWidth,
  screenHeight: innerHeight,
  pixelRatio: devicePixelRatio,
  statusBarHeight: 20,
})
const wx = {
  env: { USER_DATA_PATH: '/user' },
  canIUse: () => true,
  getSystemInfoSync: () => ({ ...windowInfo(), platform: 'ios', SDKVersion: '3.8.0' }),
  getAccountInfoSync: () => ({
    miniProgram: {
      envVersion: new URLSearchParams(location.search).get('testVersion') ?? 'release',
    },
  }),
  getWindowInfo: windowInfo,
  onWindowResize: (fn) => window.addEventListener('resize', fn),
  offWindowResize: (fn) => window.removeEventListener('resize', fn),
  getDeviceInfo: () => ({ platform: 'ios' }),
  getAppBaseInfo: () => ({ SDKVersion: '3.8.0' }),
  getLaunchOptionsSync: () => ({ path: 'pages/index/index', query: {} }),
  getEnterOptionsSync: () => ({ path: 'pages/index/index', query: {} }),
  getStorageSync: (key) => JSON.parse(localStorage.getItem(key)),
  setStorageSync(key, value) {
    if (window.full) throw Error('no space')
    localStorage.setItem(key, JSON.stringify(value))
  },
  showToast: ({ title }) => calls.push(['toast', title]),
  setClipboardData: (options) => calls.push(['clipboard', options.data]),
  getNetworkType: ({ success }) => success?.({ networkType: window.networkType ?? '4g' }),
  nextTick: (callback) => Promise.resolve().then(callback),
  createInterstitialAd({ adUnitId }) {
    calls.push(['interstitial:create', adUnitId])
    const errorListeners = new Set()
    const closeListeners = new Set()
    const loadListeners = new Set()
    return {
      load: () => {
        calls.push(['interstitial:load', adUnitId])
        if (window.interstitialFail) {
          for (const fn of errorListeners) fn({ errCode: 1004 })
          return Promise.reject({ errCode: 1004 })
        }
        for (const fn of loadListeners) fn({})
        return Promise.resolve()
      },
      show: () => {
        if (window.interstitialFail) {
          calls.push(['interstitial:error', adUnitId])
          for (const fn of errorListeners) fn({ errCode: 1004 })
          return Promise.reject({ errCode: 1004 })
        }
        calls.push(['interstitial:show', adUnitId])
        return Promise.resolve()
      },
      destroy: () => {},
      onLoad: (fn) => loadListeners.add(fn),
      offLoad: (fn) => loadListeners.delete(fn),
      onError: (fn) => errorListeners.add(fn),
      offError: (fn) => errorListeners.delete(fn),
      onClose: (fn) => closeListeners.add(fn),
      offClose: (fn) => closeListeners.delete(fn),
    }
  },
  createRewardedVideoAd({ adUnitId }) {
    calls.push(['rewarded:create', adUnitId])
    const closeListeners = new Set()
    const errorListeners = new Set()
    const loadListeners = new Set()
    return {
      load: () => {
        calls.push(['rewarded:load', adUnitId])
        if (window.rewardedOutcome === 'error') {
          for (const fn of errorListeners) fn({ errCode: 1004 })
          return Promise.reject({ errCode: 1004 })
        }
        for (const fn of loadListeners) fn({})
        return Promise.resolve()
      },
      show: () => {
        calls.push(['rewarded:show', adUnitId])
        const outcome = window.rewardedOutcome ?? 'ended'
        if (outcome === 'error') {
          for (const fn of errorListeners) fn({ errCode: 1004 })
          return Promise.reject({ errCode: 1004 })
        }
        if (outcome === 'retry-ended') {
          window.rewardedOutcome = 'ended'
          return Promise.reject({ errCode: 1004 })
        }
        setTimeout(() => {
          calls.push(['rewarded:close', outcome])
          for (const fn of closeListeners) fn({ isEnded: outcome !== 'dismissed' })
        }, 0)
        return Promise.resolve()
      },
      destroy: () => {},
      onLoad: (fn) => loadListeners.add(fn),
      offLoad: (fn) => loadListeners.delete(fn),
      onError: (fn) => {
        calls.push(['rewarded:onError'])
        errorListeners.add(fn)
      },
      offError: (fn) => errorListeners.delete(fn),
      onClose: (fn) => {
        calls.push(['rewarded:onClose'])
        closeListeners.add(fn)
      },
      offClose: (fn) => closeListeners.delete(fn),
    }
  },
  getFileSystemManager: () => ({
    async readFile({ filePath, success, fail }) {
      calls.push(['read', filePath])
      const read = (await files).transaction('files').objectStore('files').get(filePath)
      read.onsuccess = () =>
        read.result ? success({ data: read.result }) : fail({ errMsg: 'missing file' })
      read.onerror = fail
    },
    async writeFile({ filePath, data, success, fail }) {
      if (window.full) return fail({ errMsg: 'no space' })
      const write = (await files).transaction('files', 'readwrite')
      write.objectStore('files').put(data, filePath)
      write.oncomplete = () => {
        calls.push(['saved', filePath])
        success?.()
      }
      write.onabort = fail
    },
    readCompressedFile({ filePath, compressionAlgorithm, success, fail }) {
      calls.push(['decompress', filePath])
      if (compressionAlgorithm !== 'br') throw Error('unknown compression')
      readPackaged(filePath).then((data) => success({ data }), fail)
    },
  }),
  createOffscreenCanvas({ width, height }) {
    if (Math.max(width, height) > 1365) throw Error('2D canvas is larger than 1365 px')
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    return Object.assign(canvas, { createImage: () => new Image() })
  },
  createSelectorQuery() {
    const found = []
    const query = {
      in: () => query,
      select(selector) {
        return {
          fields(wanted) {
            found.push(() => {
              const element = document.querySelector('wx-page ' + selector)
              if (!element) return null
              const { width, height } = element.getBoundingClientRect()
              return { width, height, node: wanted.node ? canvasNode(element) : undefined }
            })
            return query
          },
        }
      },
      exec: (callback) => setTimeout(() => callback(found.map((read) => read()))),
    }
    return query
  },
}
// Canvas nodes have no DOM API apart from these members.
const nodes = new WeakMap()
function canvasNode(element) {
  const canvas = element.querySelector('canvas')
  if (!nodes.has(canvas))
    nodes.set(canvas, {
      get width() {
        return canvas.width
      },
      set width(value) {
        canvas.width = value
      },
      get height() {
        return canvas.height
      },
      set height(value) {
        canvas.height = value
      },
      getContext(type, options) {
        if (element.dataset.type !== 'webgl')
          throw Error('unexpected canvas type ' + element.dataset.type)
        return canvas.getContext(type, { ...options, preserveDrawingBuffer: true })
      },
      requestAnimationFrame: (callback) =>
        requestAnimationFrame((time) => {
          stats.frames++
          callback(time)
        }),
      cancelAnimationFrame: (id) => cancelAnimationFrame(id),
    })
  return nodes.get(canvas)
}

// View layer: turn the compiled template's tree into elements, reusing those already there.
const events = {
  bindtap: 'click',
  bindtouchstart: 'pointerdown',
  bindtouchmove: 'pointermove',
  catchtouchmove: 'pointermove',
  bindtouchend: 'pointerup',
  bindload: 'load',
  binderror: 'error',
  bindclose: 'close',
}
let page
function send(element, type, event, detail) {
  const describe = (e) => ({ id: e.id, dataset: { sid: e.sid }, offsetLeft: 0, offsetTop: 0 })
  const source = event.target.closest('[data-sid]') ?? element
  const box = element.getBoundingClientRect()
  const touch = {
    identifier: event.pointerId ?? 0,
    x: event.clientX - box.left,
    y: event.clientY - box.top,
  }
  page.eh({
    type,
    timeStamp: event.timeStamp,
    target: describe(source),
    currentTarget: describe(element),
    detail,
    touches: [touch],
    changedTouches: [touch],
  })
}
function build(node) {
  const element = document.createElement(node.tag)
  for (const name in events)
    if (node.attr[name])
      element.addEventListener(events[name], (event) => {
        if (events[name] === 'pointermove' && !event.buttons) return
        send(element, name.replace(/^(bind|catch)/, ''), event, {})
      })
  const inner = {
    'wx-canvas': 'canvas',
    'wx-image': 'img',
    'wx-input': 'input',
    'wx-slider': 'input',
  }[node.tag]
  if (inner) {
    element.append(document.createElement(inner))
    if (node.tag === 'wx-slider') element.firstChild.type = 'range'
    if (inner === 'input')
      element.firstChild.addEventListener('input', (event) =>
        send(element, node.tag === 'wx-slider' ? 'change' : 'input', event, {
          value: node.tag === 'wx-slider' ? +event.target.value : event.target.value,
        }),
      )
    // A touch keeps reporting to the element it started on.
    if (inner === 'canvas')
      element.addEventListener('pointerdown', (e) => element.setPointerCapture(e.pointerId))
  }
  if (node.tag === 'wx-picker')
    // The option list is a native sheet, so tests pick an entry directly.
    element.choose = (index) =>
      send(element, 'change', { target: element }, { value: String(index) })
  return element
}
function flatten(children, out = []) {
  for (const child of children)
    if (child?.tag === 'virtual') flatten(child.children, out)
    else if (typeof child !== 'object') {
      if (typeof out.at(-1) === 'string') out[out.length - 1] += child
      else out.push(String(child))
    } else out.push(child)
  return out
}
function update(parent, children) {
  const wanted = flatten(children).filter((c) => c !== '')
  const old = new Map([...parent.childNodes].filter((n) => n.sid).map((n) => [n.sid, n]))
  const next = wanted.map((node) => {
    if (typeof node === 'string') return document.createTextNode(node.trim() && node)
    const { attr } = node
    // A node that gains or loses handlers comes from another template and is made anew.
    const bound = Object.keys(events)
      .filter((name) => attr[name])
      .join()
    let element = old.get(attr['data-sid'])
    if (element?.bound !== bound) element = build(node)
    element.bound = bound
    element.sid = attr['data-sid']
    element.dataset.sid = element.sid
    if (attr.id) element.id = attr.id
    if (element.className !== (attr.class ?? '')) element.className = attr.class ?? ''
    if (element.styled !== attr.style) element.style.cssText = element.styled = attr.style ?? ''
    const field = element.firstChild
    if (node.tag === 'wx-image') {
      if (!/^(data:|\/)/.test(attr.src)) throw Error('image path ' + attr.src)
      if (field.getAttribute('src') !== attr.src) field.src = attr.src
      field.style.objectFit = attr.mode === 'aspectFit' ? 'contain' : 'fill'
    } else if (node.tag === 'wx-slider') {
      Object.assign(field, {
        min: attr.min,
        max: attr.max,
        step: attr.step,
        disabled: !!attr.disabled,
      })
      field.value = attr.value
      field.style.accentColor = attr.activeColor
    } else if (node.tag === 'wx-input') {
      field.placeholder = attr.placeholder
      if (field.value !== attr.value) field.value = attr.value
    } else if (node.tag === 'wx-canvas') element.dataset.type = attr.type
    else if (node.tag === 'wx-ad' || node.tag === 'wx-ad-custom') {
      for (const [key, name] of [
        ['unitId', 'unit-id'],
        ['adIntervals', 'ad-intervals'],
      ])
        if (attr[key] !== undefined && attr[key] !== '')
          element.setAttribute(name, String(attr[key]))
        else element.removeAttribute(name)
    } else update(element, node.children)
    return element
  })
  const same =
    next.length === parent.childNodes.length &&
    next.every(
      (n, i) =>
        n === parent.childNodes[i] ||
        (n.nodeType === 3 &&
          parent.childNodes[i].nodeType === 3 &&
          parent.childNodes[i].data === n.data),
    )
  if (!same) parent.replaceChildren(...next)
}

const host = {
  pages: [],
  App(app) {
    host.app = app
  },
  Component() {},
  Page(options) {
    host.options = options
  },
}
window.stats = { updates: 0, bytes: 0, frames: 0 }
window.start = () => {
  load('app.js')
  host.app.onLaunch?.({ path: 'pages/index/index', query: {} })
  host.app.onShow?.({})
  load('pages/index/index.js')
  const definition = host.options
  const root = document.createElement('wx-page')
  document.body.append(root)
  const render = window.$gwx('pages/index/index.wxml')
  page = Object.assign(Object.create(null), definition, definition.methods, {
    route: 'pages/index/index',
    data: structuredClone(definition.data ?? {}),
    setData(changes, done) {
      const plain = JSON.stringify(changes)
      stats.updates++
      stats.bytes += plain.length
      for (const [path, value] of Object.entries(JSON.parse(plain))) {
        const keys = path.replace(/\.?\[(\d+)\]/g, '.$1').split('.')
        let target = page.data
        for (const key of keys.slice(0, -1)) target = target[key] ??= {}
        target[keys.at(-1)] = value
      }
      update(root, render(page.data, {}).children)
      setTimeout(() => done?.())
    },
  })
  host.pages.push(page)
  window.page = page
  const query = Object.fromEntries(new URLSearchParams(window.location.search))
  page.onLoad(query)
  page.onShow?.()
  page.onReady?.()
}
