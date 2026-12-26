# 三端说明

网页、小红书小工具和微信小程序共用 `src/`。食材、刀法、步骤、文案、界面、样式和切割算法都只有一份，修改后运行 `npm run build:all`，三个版本同时更新。

## 产物

| 版本   | 单独构建               | 产物                     | 更新方式                   |
| ------ | ---------------------- | ------------------------ | -------------------------- |
| 网页   | `npm run build`        | `dist/`                  | 推送后由 GitHub Pages 部署 |
| 小红书 | `npm run build:xhs`    | `release/cutlab-xhs.zip` | 在小红书上传新版本并送审   |
| 微信   | `npm run build:wechat` | `dist-wechat/`           | 用微信开发者工具上传并送审 |

小红书和微信都不允许从自己的服务器下发新代码，因此构建可以同步，上线仍要各自上传和审核。

## 平台差异

| 文件                      | 作用                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `src/platform.ts`         | 课程加载、存储、链接、缩略图。小红书和微信各有一份同名替换                             |
| `src/surface.ts`          | 三维画布、触摸、标注。微信有一份同名替换                                               |
| `wechat/src/elements.jsx` | 把共用界面里的 HTML 元素换成小程序组件                                                 |
| `wechat/build.mjs`        | 把 `src/style.css` 转成小程序样式，用微信的编译器检查模板和样式，并检查主包不超过 2 MB |
| `scripts/engine.mjs`      | 生成两端都能用的 Manifold 切割引擎                                                     |

网页下载预先切好的课程。小红书和微信不下载课程，由设备现场切割，用的是同一套算法。

在 `src/` 里使用新的 HTML 元素或浏览器接口时，微信端可能需要在上述文件里补对应写法，跑一遍微信检查就能发现。

## 检查

| 命令                                               | 范围                                              |
| -------------------------------------------------- | ------------------------------------------------- |
| `npm test`                                         | 几何与时间线                                      |
| `npm run browser`                                  | 网页版流程，需先运行 `npm run dev`                |
| `node --experimental-strip-types tests/engine.mjs` | 小红书引擎与网页课程逐位比较，271 课              |
| `node --experimental-strip-types tests/xhs.mjs`    | 小红书产物的流程和 271 课，屏蔽容器禁用的接口     |
| `node --experimental-strip-types tests/wechat.mjs` | 微信产物的流程和 271 课，在浏览器里模拟小程序环境 |

小红书还可以用官方模拟器复查：`redapp dev --dir dist-xhs`。它会显示状态栏和右上角按钮的遮挡，页面通过 `getWindowInfo` 留出这些位置。

后三条可以加 `序号 总份数` 分开并行，例如 `0 6`。加 `ENGINE=webkit` 用 Safari 内核运行。

## 限制

- 微信检查运行的是真实产物，模板和样式由微信的编译器处理，但环境是模拟的。真机的 WebGL、WebAssembly、滑块和选择器要在微信开发者工具和手机上确认。
- 微信需要基础库 2.24.0 或以上，iOS 建议 15.4 或以上。WebGL 不支持真机调试，要用预览。
- 小红书容器禁止 WebAssembly 和 Worker，切割在主线程进行，切换课程时会短暂停顿。
- 上传微信前，把 `wechat/project.config.json` 里的 `appid` 换成自己的。

## 依据

- 小红书：[小工具容器能力清单](https://fe-video-qc.xhscdn.com/fe-platform-file/104101b8323q4m0uaga06277180ac7t8006ptl0e12ek1g)
- 微信：[WXWebAssembly](https://developers.weixin.qq.com/miniprogram/dev/framework/performance/wasm.html)、[画布](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/canvas.html)、[Canvas.getContext](https://developers.weixin.qq.com/miniprogram/dev/api/canvas/Canvas.getContext.html)、[分包大小](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages.html)
- 小程序构建：[Taro](https://github.com/NervJS/taro)
