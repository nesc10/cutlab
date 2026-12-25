# Cutlab · 3D 交互式刀工课堂

一个免费开源的中文三维交互式刀工学习与自由试切工具。选择常见食材、起始形态与刀法，即可在浏览器中逐刀播放、360° 自由旋转、切换机位、单块翻转观察底面，并在「自由实验」中自行调整角度实时试切。

👉 **[立即在线体验 Cutlab](https://nesc10.github.io/cutlab/)**（或直接打开指定课例：[牛外脊 · 逆纹切片](https://nesc10.github.io/cutlab/?food=beef&cut=meatSlice) / [青椒 · 纵切椒丝](https://nesc10.github.io/cutlab/?food=pepper&cut=pepper) / [自由实验](https://nesc10.github.io/cutlab/?food=carrot&lab=1)）

> **39 种常见食材** · **70 种起始形态** · **39 种刀法** · **271 节三维分步演示** · **纯前端静态运行（零后端 / 零登录 / 无外部贴图或 Blender 依赖）**

![Cutlab 刀工课堂桌面端界面](docs/classroom.webp)

## 主要特性

- **真实 3D 实体切割**：基于 Three.js 与 Manifold 3D 构造封闭几何体，完整保留每一刀产生的切面、边角料、莲藕九孔与青椒空腔等结构，拒绝贴图替代。
- **贴近厨房的起始形态**：25 种食材支持切换起始形态（如冬瓜/南瓜的整个、半片、单片，大白菜的整颗、半颗、单叶，小葱的整株、葱白、葱绿），切换时自动保留共有刀法。
- **多模式与多视角观察**：支持「自动演示」「分步教学」「自由观察」三种学习模式，提供 0.25×～2× 变速、等轴/俯视/正视/侧视/厨师视角、单块观察与原料成品前后对比。
- **自由实验沙盒**：实时调整刀刃夹角（30°–90°）、食材滚动角（0°–180°）、毫米级落刀位置及 90° 片厚，自动提示有效落刀区间，支持连续切割、撤销、重做与回放。
- **URL 课程直达与本地记录**：支持一键复制课程链接分享具体课程（例如 `?food=beef&cut=meatSlice`、`?food=pepper&cut=pepper`、`?food=carrot&lab=1`），收藏与历史记录保存在本地浏览器。

![Cutlab 自由实验沙盒](docs/lab.webp)

![Cutlab 移动端响应式界面](docs/mobile.webp)

## 本地运行

需要 **Node 22.18+** 或 **Node 24+** 与 npm（当前验证环境为 Node 25.6.1）。在仓库根目录执行：

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

`predev` 会预烘焙全部 271 节课程数据，首次启动需要约二十余秒。启动后打开 `http://127.0.0.1:5173/`。

构建生产静态包并本地预览：

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

打开 `http://127.0.0.1:4173/`。本站为静态 HTTP 应用，直接用 `file://` 打开 `index.html` 会因浏览器限制无法加载模块、WASM 与课程二进制文件；也可用 `python3 -m http.server 4173 --bind 127.0.0.1` 在 `dist/` 目录下启动静态服务。

## 部署到 GitHub Pages

仓库已内置自动构建部署工作流 [.github/workflows/deploy.yml](.github/workflows/deploy.yml)：

1. 将本仓库推送到 GitHub 的 `main` 分支。
2. 打开仓库 **Settings → Pages**，在 **Build and deployment → Source** 中选择 **GitHub Actions**。
3. 工作流会自动使用 Node 24 执行 `npm ci`、`npm test` 和 `npm run build`（相对路径 `--base=./`，原生兼容 `/<repo>/` 子路径），并将 `dist/` 发布到 GitHub Pages。

若部署至其他静态托管平台（如 Vercel、Cloudflare Pages）：

- 仓库内置的 [vercel.json](vercel.json) 已声明构建命令 `npm run build` 与输出目录 `dist`。
- 请确保 `.wasm` 以 `application/wasm` 提供，且按字节原样提供 `.bin`（应用在浏览器端自行解压内置 gzip 载荷），无需额外服务端重写规则或 API Key。

## 快捷操作说明

- **搜索与形态**：在「食材库」中搜食材名、英文名或「半片冬瓜」等形态关键词；在「可用刀法」中支持搜索别名（如「象眼片」「轮切」）。
- **键盘快捷键**：焦点在视图区时，`Space` 播放/暂停，`←` / `→` 按步切换，`Shift + ←/→` 逐刀切换，`Home` 回到开头，`Esc` 关闭弹窗或退出沉浸视图。
- **手势与视角**：拖拽旋转、滚轮或双指缩放、右键或双指平移；单块观察模式下可旋转查看底面切口与毫米外接尺寸。
- **课程直达参数**：支持 `?food=<食材ID>&cut=<刀法ID>`、`?food=<食材ID>&lab=1` 以及 `&mode=step` / `&mode=observe`。

## 测试与扩展

```sh
npm test                                               # 286 项几何、内容、时间轴与路由测试
npx playwright install chromium firefox webkit         # 首次运行浏览器测试前安装引擎
CUTLAB_URL=http://127.0.0.1:4173/ npm run browser      # 生产构建三引擎浏览器验证
node --experimental-strip-types tests/coverage.mjs     # 全量 70 形态 / 271 课覆盖检查
```

其他辅助脚本：`node scripts/demo.mjs`（录屏导出演示视频）、`node tests/gallery.mjs`（生成 271 课缩略总览图）、`node scripts/thumbnails.mjs`（刷新食材缩略图）。

## 教学边界与安全说明

- 所有尺寸、角度与滚转参数均为教学示例，实际下厨请根据食材粗细与菜肴需求灵活调整。
- 动画属于三维几何教学抽象，未模拟手部扶菜、软质叶片弯曲、形变及拉伸动作；分片切丝/切丁动画为展示空间对应关系保持相对位置，实际操作请少量平放分批切。
- 下厨请保持砧板防滑、指尖内扣、生熟分开。更多边界说明见 [KNOWN_ISSUES.md](KNOWN_ISSUES.md)。

## 技术文档与资料索引

- [架构与扩展指南](ARCHITECTURE.md)
- [平台技术选型与微信小程序调研](DECISIONS.md)
- [刀工文献与来源调研](RESEARCH.md)
- [33 种蔬菜实拍对照与模型核对](reference/README.md)
- [B 站参考视频逐段核对记录](VIDEO_REVIEW.md)
- [测试报告与实测数据](TEST_REPORT.md)
- [已知限制与待验证项](KNOWN_ISSUES.md)
- [第三方资产与依赖许可说明](ASSET_LICENSES.md)
- [开发路线图](ROADMAP.md)

## English Summary

Cutlab is an open-source, Chinese-language interactive 3D knife-skills classroom and manual cutting sandbox built with React, Three.js and Manifold 3D WASM. It ships 39 ingredients across 70 starting forms, 39 named methods and 271 pre-baked lessons with deterministic playback, single-piece inspection, before/after comparison, URL deep linking and an in-browser WebAssembly experimentation lab — 100% static with no backend, sign-in or remote asset dependencies.

## 开源许可

- Cutlab 源代码、程序化三维模型、着色器、界面与静态构建产物采用 [GNU AGPL-3.0](LICENSE) 开源协议（若基于本项目修改并对外提供网络服务、网页部署或小程序等，须同样以 AGPL-3.0 开源对应完整源代码）。
- 第三方运行时依赖许可清单见 [ASSET_LICENSES.md](ASSET_LICENSES.md) 与 [public/THIRD_PARTY_LICENSES.txt](public/THIRD_PARTY_LICENSES.txt)。
- `reference/` 目录中的 38 张蔬菜实拍参考图仅用于开发对照、不进入网站构建产物，各自保留原 Wikimedia Commons 署名与许可协议，详见 [reference/README.md](reference/README.md)。
