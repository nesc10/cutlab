# Assets and licenses

Cutlab's source code, procedural geometry, shaders, textures, brand mark and generated web assets are licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE).

All food solids, cut surfaces, board and cleaver geometry, shader code, procedural textures and the brand mark are authored here. The catalog thumbnails in public/produce are rendered locally from those same solids by tests/thumbnail.html. No external models, fonts, recordings, photographs, illustrations, stock textures or music ship in the web client. Browser evidence and the silent MP4 depict this app.

The [reference index](reference/README.md) lists attribution, source links and per-image license terms for 38 unmodified Wikimedia Commons previews of 33 vegetables. The reference directory is included only in the source tree. The models use measurements chosen for teaching and code-authored profiles. No photo is used in a mesh or a material.

Runtime notices are reproduced in [public/THIRD_PARTY_LICENSES.txt](public/THIRD_PARTY_LICENSES.txt), also copied into the static build. Versions are pinned by package-lock.json.

|Dependency|License|Purpose|
|---|---|---|
|[React, React DOM and Scheduler](https://github.com/facebook/react)|MIT|Web interface|
|[Three.js and example modules](https://github.com/mrdoob/three.js)|MIT|Renderer, orbit controls, rounded geometry|
|[Lucide](https://github.com/lucide-icons/lucide)|ISC and included Feather MIT terms|Interface icons|
|[Manifold](https://github.com/elalish/manifold)|Apache 2.0|Solid compilation and runtime experiment WASM|

Playwright, FFmpeg, Vite, Prettier and TypeScript are development tools. Their executables are not part of the static package. Culinary links are references. Teaching text, choices of dimensions and examples are written for Cutlab. The four linked Bilibili videos are cited in VIDEO_REVIEW.md. Their frames, audio and subtitles are excluded from distribution.
