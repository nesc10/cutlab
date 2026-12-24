# Cutlab checkpoint

Phase 5 Web delivery, 24 December 2026. The requested architecture is a shared TypeScript core, React Web delivery first and native WeChat UI later. All solids and materials are procedural. The repository is local.

Completed work covers 39 ingredients across 41 preparation entries, 36 named methods and 190 pairings, deterministic playback, step and observation modes, manual experiments, search, local learning history, bookmarks, responsive controls, a static build and recorded examples. The latest run passed 201 Node checks and the production browser suite. See [TEST_REPORT.md](TEST_REPORT.md) for inputs and tolerances.

See [VIDEO_REVIEW.md](VIDEO_REVIEW.md) for time-linked checks of four user references. The latest changes group repeated strokes in guided playback, remove dish data, add six boneless proteins, separate napa preparations, and refine stems, caps, leaves, pepper walls and the final layout.

The [reference index](reference/README.md) covers 33 vegetables with 38 credited photos. Pepper, winter melon and both green onion entries now start before trimming. The picker shows only cut names, the library reveals the current row and the step list highlights a single current step. The dicing engine separates disconnected irregular fragments before a later pass.

The current technical risks are mobile graphics throughput, course delivery within WeChat size limits, nonrigid ingredients and remaining advanced preparation operations. See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Physical device profiling and culinary review remain open.

To resume, inspect AGENTS.md, this file, git status and git log. Run `npm test` and `npm run build`. Serve dist on loopback with `npm run preview -- --host 127.0.0.1 --port 4173`. Verify the release with `CUTLAB_URL=http://127.0.0.1:4173/ npm run browser`. For the next platform checkpoint measure the three reference lessons in the native Mini Program environment before picking a worker adapter. Do not publish or push.
