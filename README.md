# Cutlab · 3D 交互式刀工课堂

Cutlab 以微信小程序为主，也可以[在浏览器中使用](https://nesc10.github.io/cutlab/)。[食材库](src/produce.ts)和[刀法目录](src/catalog.ts)包含 39 种食材、70 种起始形态和 39 种刀法，共 271 节演示。支持自动演示、分步教学、自由观察、变速、单块翻转、前后对比和自由实验。

## 微信小程序

使用 Node.js 22.18 或更高版本。在仓库根目录运行以下命令，再用微信开发者工具导入 `dist-wechat/`。本地 AppID 可放入 `wechat/appid.txt`，缺省时以游客模式构建。广告单元由构建环境变量 `BANNER_UNIT` 指定，未设置时显示刀工小贴士。

```sh
npm ci
npm ci --prefix wechat
npm run build:wechat
```

首课和贴图随主包提供，其余课程按起始形态[分包加载](wechat/src/platform.ts)。[课程编码](src/lessonPack.ts)保留原始坐标、三角面和边角料。自由实验在首次使用时加载 [Manifold 引擎](scripts/engine.mjs)，按用户输入现场切割。两端共用[切割算法](src/engine.ts)，尺寸单位为 mm。

## 构建和验证

| 命令 | 检查范围 |
| --- | --- |
| `npm test` | 几何、体积守恒、分步回放、课程压缩和合并绘制 |
| `npm run build:all` | 构建网页和小程序，检查微信模板、样式、包体 |
| `node --experimental-strip-types tests/engine.mjs` | 比对 271 课的微信引擎结果、分包数据和网页课程 |
| `node --experimental-strip-types tests/wechat.mjs` | 在浏览器中运行微信产物，检查所有课程和交互流程 |
| `PROFILE=1 node --experimental-strip-types tests/wechat.mjs` | 采样首课、莲藕切丁收尾与连续排布，记录就绪时间、绘制频率和页面更新 |
| `npm run dev` 和 `npm run browser` | 启动网页开发服务，再在另一个终端运行网页回归 |

微信测试需先构建，默认使用 Chromium，设置 `ENGINE=webkit` 可切换浏览器内核。修改砧板或菜刀纹理后运行 `node scripts/textures.mjs`，再重新构建。测试截图和报告保存在本地 `evidence/`。

[移动端渲染](src/viewer.ts)以每秒 60 帧为目标。微信画布关闭多重采样抗锯齿，播放时根据负载降低绘制分辨率，暂停观察时最高使用 2 倍像素比。静止阶段复用上一帧，页面隐藏时停止播放循环。[浏览器模拟](tests/wechat/host.js)的回调频率不能代表手机实际显示帧率。请用微信预览在目标手机上连续循环播放，检查帧时间、功耗、温升和后台恢复。

微信开发版的[帧率显示](wechat/src/surface.ts)每 0.5 秒更新一次。“播放”统计每秒推进时间线的次数，“绘制”统计每秒提交的三维画面数，静止时后者会降低。两项均不代表屏幕实际刷新率。暂停或切入后台时停止采样，体验版和正式版隐藏该显示。

微信接口参考 [Canvas](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/canvas.html)、[分包异步化](https://developers.weixin.qq.com/miniprogram/dev/framework/subpackages/async.html)、[压缩文件读取](https://developers.weixin.qq.com/miniprogram/dev/api/file/FileSystemManager.readCompressedFile.html)和 [WXWebAssembly](https://developers.weixin.qq.com/miniprogram/dev/framework/performance/wasm.html)。

## 许可

[AGPL-3.0](LICENSE) · [第三方许可](public/THIRD_PARTY_LICENSES.txt)
