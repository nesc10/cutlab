# Cutlab · 3D 交互式刀工课堂

免费开源的中文刀工学习工具。选择食材和刀法，在浏览器里逐刀播放、360° 旋转观察，也可以自己调整角度试切。

👉 **[立即在线体验 Cutlab](https://nesc10.github.io/cutlab/)**

![Cutlab 刀工课堂桌面端界面](docs/classroom.webp)

## 主要功能

- **课程**：39 种食材、70 种起始形态、39 种刀法，共 271 节三维演示。
- **真实切割**：每一刀都由 Three.js 与 Manifold 3D 实际切开几何体，保留切面、孔洞、空腔和边角料。
- **观察**：自动演示、分步教学和自由观察，支持 0.25× 至 2× 变速、多个视角、单块翻转和切前切后对比。
- **自由实验**：调整刀刃夹角、食材滚动角、落刀位置和片厚，可撤销、重做和回放。
- **分享与记录**：可复制课程链接；收藏和历史只保存在本地浏览器，无需注册。

![Cutlab 自由实验](docs/lab.webp)

## 本地运行

需要 Node 22.18 或更高版本。首次启动会预生成全部课程，约需二十余秒。

```sh
npm ci
npm run dev
```

## 网页、小红书与微信

三个版本共用 `src/` 里的同一份源码，改一处后用一条命令全部重新构建。差异、限制和检查范围见[三端说明](docs/platforms.md)。

```sh
npm ci --prefix wechat
npm run build:all
```

## 许可

[AGPL-3.0](LICENSE)

---

Cutlab is an open-source, Chinese-language interactive 3D knife-skills classroom built with React, Three.js and Manifold 3D. It runs entirely in the browser, with no backend or sign-in.
