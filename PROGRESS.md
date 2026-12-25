# Cutlab checkpoint

Phase 5 Web delivery, 24 December 2026. The requested architecture is a shared TypeScript core, React Web delivery first and native WeChat UI later. All solids and materials are procedural. The local checkout is now named `cutlab`. Run commands from this directory and restart previously running Vite processes after a folder rename.

Completed work covers 39 ingredients across 70 preparation entries, 39 named methods and 271 pairings, deterministic playback, step and observation modes, manual experiments, search, URL deep linking and link copying, local learning history, bookmarks, responsive controls, a static build, GitHub Pages Actions workflow, AGPL-3.0 license, favicon/OG social metadata and recorded examples. The latest run passed 286 Node checks and the production browser suite. See [TEST_REPORT.md](TEST_REPORT.md) for inputs and tolerances.

See [VIDEO_REVIEW.md](VIDEO_REVIEW.md) for time-linked checks of four user references. The latest changes group repeated strokes in guided playback, remove dish data, add six boneless proteins, separate napa preparations, and refine stems, caps, leaves, pepper walls and the final layout.

The [reference index](reference/README.md) covers 33 vegetables with 38 credited photos. Whole pepper, whole winter melon and both whole green onion entries start before trimming. The picker shows only cut names, the library reveals the current row and the step list highlights a single current step. The dicing engine separates disconnected irregular fragments before a later pass.

All teaching timelines start at the first operation at time zero. Cleaning and placement guidance remains under 要点提示. The lab checks the projected limits of the remaining mesh and records an action only after the geometry worker succeeds. A failed trial leaves the selected settings, prior stock and redo history intact.

The two destinations are 刀工课堂 and 自由实验. Both share one library row per ingredient. The 起始形态 selector appears for the 25 ingredients with multiple forms. The library groups names before the middle dot in `src/produce.ts`. Keep the first entry as the default and preserve individual form IDs for bookmarks and history. Winter melon starts whole, as a 28 mm round or a half round. Pumpkin starts whole with the hard stem removed, as a cleaned half or as a single 28 mm slice. Additional forms include longitudinal halves, pepper panels, whole heads and detached leaves, green onion sections, mushroom parts and tender stems. Run `node --experimental-strip-types tests/coverage.mjs` on the production preview to verify the picker, course boundaries and mobile form changes.

The current technical risks are mobile graphics throughput, course delivery within WeChat size limits, nonrigid ingredients and remaining advanced preparation operations. See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Physical device profiling and culinary review remain open.

To resume, inspect AGENTS.md, this file, git status and git log. Run `npm test` and `npm run build`. Serve dist on loopback with `npm run preview -- --host 127.0.0.1 --port 4173`. Verify the release with `CUTLAB_URL=http://127.0.0.1:4173/ npm run browser`. For the next platform checkpoint measure the three reference lessons in the native Mini Program environment before picking a worker adapter. Do not publish or push.
