# 两端说明

网页和微信小程序共用 `src/`。食材、刀法、步骤、文案、界面、样式和切割算法都只有一份，修改后运行 `npm run build:all`，两个版本同时更新。两端有取舍时以微信为先。

## 产物

| 版本 | 单独构建               | 产物           | 更新方式                             |
| ---- | ---------------------- | -------------- | ------------------------------------ |
| 网页 | `npm run build`        | `dist/`        | 推送到 `main` 后由 GitHub Pages 部署 |
| 微信 | `npm run build:wechat` | `dist-wechat/` | 用微信开发者工具上传并送审           |

微信不允许从自己的服务器下发新代码，因此构建可以同步，上线仍要单独上传和审核。

## 平台差异

| 文件                      | 作用                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `src/platform.ts`         | 课程加载、链接、缩略图、广告位。微信有一份同名替换                                          |
| `src/surface.ts`          | 三维画布、触摸、标注。微信有一份同名替换                                                    |
| `wechat/src/elements.jsx` | 把共用界面里的 HTML 元素换成小程序组件                                                      |
| `wechat/build.mjs`        | 把 `src/style.css` 转成小程序样式，把课程打进分包，用微信的编译器检查模板和样式，并检查大小 |
| `src/lessonPack.ts`       | 微信课程的无损压缩格式                                                                      |
| `scripts/engine.mjs`      | 生成微信能用的 Manifold 切割引擎                                                            |
| `scripts/textures.mjs`    | 预先画好砧板和菜刀的贴图，存到 `wechat/textures/`                                           |

两端的 271 课都由 `npm run bake` 预先切好。只有自由实验在设备上现场切割，用的是同一套算法。网页有复制课程链接的按钮，微信改用右上角的分享菜单。参考来源在网页里直接打开，在微信里点一下复制链接。

在 `src/` 里使用新的 HTML 元素或浏览器接口时，微信端可能需要在上述文件里补对应写法，跑一遍微信检查就能发现。

## 微信分包

微信小程序在手机上切割很慢，所以课程随包下发。每种起始形态一个分包，第一次选到时下载。打开后的第一课和砧板、菜刀贴图放在主包，不用等下载。切割引擎单独一个分包，进入自由实验时才下载。

总量约 6.1 MB，主包约 1.8 MB。微信的上限是全部 30 MB、单个包 2 MB，超过时构建会报错。开发者工具找不到没有页面的分包，所以每个分包带一个跳回首页的空白页。

`src/lessonPack.ts` 让一种起始形态的所有课程共用一份顶点和三角面，相邻三角面依次排列，再用 Brotli 压缩。坐标逐位保留，只有顶点编号和三角面的存放顺序不同。改了 `board()` 或 `cleaver()` 之后要重新运行 `node scripts/textures.mjs`。

## 广告位

横幅位于课程简介和刀法步骤之间，手机第一屏就能完整看到。这里固定留出至少 100 px，没有广告或广告加载失败时显示刀工小贴士，网页始终显示小贴士。开通流量主并新建 Banner 广告位后，把广告单元编号填进 `wechat/config/index.js` 的 `BANNER_UNIT`。

## 检查

| 命令                                               | 范围                                              |
| -------------------------------------------------- | ------------------------------------------------- |
| `npm test`                                         | 几何、时间线与课程压缩格式                        |
| `npm run browser`                                  | 网页版流程，需先运行 `npm run dev`                |
| `node --experimental-strip-types tests/engine.mjs` | 微信引擎、微信课程文件与网页课程逐位比较，271 课  |
| `node --experimental-strip-types tests/wechat.mjs` | 微信产物的流程和 271 课，在浏览器里模拟小程序环境 |

后两条要先运行 `npm run build:all`，可以加 `序号 总份数` 分开并行，例如 `0 6`。微信检查加 `ENGINE=webkit` 用 Safari 内核运行。

## 限制

- 微信检查运行的是真实产物，模板和样式由微信的编译器处理，但环境是模拟的。真机的 WebGL、WebAssembly、滑块和选择器要在微信开发者工具和手机上确认。
- 开发者工具的一次上传超过 10 分钟会中断。代码包传到上海的服务器，从国外上传时丢包多，会明显变慢，失败后换个时间或网络再传。
- 微信不提供普通分包的下载进度，进度条按完成的阶段前进。
- 微信需要基础库 2.24.0 或以上，iOS 建议 15.4 或以上。WebGL 不支持真机调试，要用预览。
- `wechat/project.config.json` 里的 `appid` 是已注册的“Cutlab刀工”，换账号时改这里。小程序备案完成前不能发布。

## 依据

- 微信：[WXWebAssembly](https://developers.weixin.qq.com/miniprogram/dev/framework/performance/wasm.html)、[画布](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/canvas.html)、[Canvas.getContext](https://developers.weixin.qq.com/miniprogram/dev/api/canvas/Canvas.getContext.html)、[分包大小](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages.html)、[分包异步化](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages/async.html)、[readCompressedFile](https://developers.weixin.qq.com/miniprogram/dev/api/file/FileSystemManager.readCompressedFile.html)、[Banner 广告](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/ad/banner-ad.html)
- 小程序构建：[Taro](https://github.com/NervJS/taro)
