# Cutlab

An interactive, Chinese-language knife skills reference. Select an ingredient and method, play or step through cuts, orbit an individual piece and compare the result with the original. The catalog contains 39 ingredients, 70 preparation entries, 39 named methods and 271 pairings. Dimensions are examples. The release uses procedural models, reproducible mesh operations and static assets. It has no service backend, sign-in, remote asset dependency or Blender step.

## Run locally

Use Node 22.18+ or Node 24+ with npm. Validation used Node 25.6.1. From the repository root run the following commands.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

The predev command bakes all lessons, so the server takes a little time to appear. Open [the local development site](http://127.0.0.1:5173/). For the distributable build use the following commands.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open [the production preview](http://127.0.0.1:4173/). This is a static HTTP site. Opening index.html with file:// prevents module, WASM and data requests. An extracted release can also be served from its directory with `python3 -m http.server 4173 --bind 127.0.0.1`.

## Learn

- In 刀工课堂 and 自由实验, select an ingredient from 食材库. Each appears once. Use 起始形态 to choose another starting shape when available. Searching for 半片冬瓜 selects the half round when you open 冬瓜. Reopening the selected ingredient preserves the current form and progress.
- Start with 胡萝卜 → 滚刀块. Compare the blade direction, blade inclination, roll and axial pitch under 刀法步骤 and 要点提示.
- Try 莲藕 → 圆片 → 单块观察 → 侧视图. Switch pieces to compare the exposed end with a fresh cut face. The dimensions shown are local bounding box lengths.
- Try 土豆 → 切丁. Go to the last cut in each direction to see sheets, sticks and dice. The animation preserves their registration to illustrate the grid. In the kitchen, rest small batches flat before continuing.
- In 分步教学 the first press plays the first cutting operation. See 要点提示 for washing, trimming and positioning notes. Repeated strokes in one operation play together. Use knife navigation to inspect individual passes.
- Choose 青椒 → 纵切椒丝 to start from a whole green pepper. Compare it with 切圈 and 对半切. Compare 冬瓜·整个, 单片 and 半片, or 南瓜·整个, 半个 and 单片. The form switch keeps a shared method selected. Try 小葱·整株, 葱白 and 葱绿 to compare their first cuts.
- Compare 大白菜·单叶, 大白菜·半颗 and 大白菜·整颗. The first starts with a detached leaf. The second keeps a common root until the last cut. The third goes lengthwise through the core.
- Try 杏鲍菇 → 纵切长片 to see the stem and cap in section. Compare 横切肉条 on 牛外脊 with the grain guide enabled.
- Search for ingredients in 食材库 and cut names or aliases in 可用刀法. Use both together in saved and recent courses. Bookmark a course with the title icon. Bookmarks, recent visits and viewed results stay in the current browser.
- Space plays and pauses when the viewer has focus. Left and right step through the clock. Shift plus an arrow moves by cut. Home resets the timeline. Escape closes menus. Orbit by dragging, pan with the right button or two fingers, and zoom with the wheel or a pinch.
- In 自由实验 change the blade angle, turn or axial position. At 90° an additional thickness control is available. Execute a cut, undo or redo, and replay the current sequence. Teaching data remains unchanged. All manual cuts target only the remaining stock. Out-of-range positions display a suggested interval. Adjust the setting and cut again directly. Failed operations leave the history unchanged.

## Check and extend

Run `npm test` for geometry, content and timeline tests. For browser tests install the Playwright engines with `npx playwright install chromium firefox webkit`, start the local site and run `npm run browser`. Set `CUTLAB_URL=http://127.0.0.1:4173/` to test the built site. `node --experimental-strip-types tests/coverage.mjs` checks all course entries against the preview at 4173. `node scripts/demo.mjs` uses Playwright and FFmpeg to record the core examples. With the development server on 5173, `node tests/gallery.mjs` makes the contact sheets and `node scripts/thumbnails.mjs` refreshes the small catalog images.

See [architecture and authoring](ARCHITECTURE.md), [platform choices](DECISIONS.md), [culinary research](RESEARCH.md), [photo references and model comparisons](reference/README.md), [video checks in Chinese](VIDEO_REVIEW.md), [test evidence](TEST_REPORT.md), [known issues](KNOWN_ISSUES.md), [licenses](ASSET_LICENSES.md) and [roadmap](ROADMAP.md).

## Static hosting

`npm run build` outputs `dist/` with relative asset paths. The included vercel.json specifies the build command and static directory. The same options work on Cloudflare Pages. For a project subdirectory on GitHub Pages serve the contents of dist with index.html at the site root. Serve .wasm as application/wasm. Preserve .bin files byte for byte. Their gzip payload is decoded by the app. No rewrite rules or remote API keys are required. No publishing job is configured.
