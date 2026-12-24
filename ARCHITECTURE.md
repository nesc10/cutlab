# Geometry and playback

## Coordinate frame

One scene unit is 1 mm. X is the food's approximate long axis, positive to the right. Y points up from the board. Positive Z faces the chef. Positive roll is a right-handed rotation about X. The blade stays upright. Its projected direction is (cos a, 0, sin a) where a is the angle from the long axis. The normal for transverse and diagonal cuts is (sin a, 0, −cos a). For a longitudinal plane we choose (0, 0, 1) so separated strips move toward the viewer. Transform this normal by the inverse roll before passing it to the solid kernel. The plane offset is x sin a for a cross-cut and z for a longitudinal cut. The angle on the board, inclination to the board, roll and spacing are separate values.

## From a model to a frame

1. `src/produce.ts` defines metric profiles, food-specific deformation and constructive solid geometry. Ring meshes use fixed sampling. Lotus channels are real subtracted bores. Hollow peppers start at the prepared stage. Branches and leaves use unions. The renderer shades layers and seed regions analytically using untransformed positions.
2. `src/engine.ts` compiles stroke data with Manifold. A split registers both children, retains the parent mesh snapshot for replay and deletes the consumed native solid. Source triangle runs distinguish peel from new planar faces. A bisection on the remaining volume selects successive rolling offsets. For partial cuts a narrow Boolean cutter stops above the board. The removed slot is preserved in the waste ledger.
3. `scripts/bake.mjs` emits one gzip file per pairing. A little-endian 32-bit header length precedes UTF-8 JSON, zero padding to four bytes, then each mesh's Float32 XYZ triples and Uint16 triangle indices with four-byte alignment. The header records lengths, material ranges, bounds, volume, genus and the stroke graph. The build checks every decoded index and position against the source. `src/lessonFile.ts` separates raw decoding from Web decompression.
4. `src/timeline.ts` samples a clock without integrating physics. Rotation, alignment, downward stroke, contact, lift and separation have distinct phases. At contact the two registered children meet at the parent's cut plane. Earlier pieces are carried forward. Parallel cuts open gaps on the released side. The transition from sticks to dice preserves lateral gaps along Z, which leaves X planes unchanged. For other direction changes, previous gaps close before the next plane is applied.
5. `src/useLesson.ts` owns the request lifecycle and clock. It aborts obsolete loads, terminates workers and keeps one standard course in memory. The normal web path fetches one binary. Experiments and the compatibility path for browsers lacking DecompressionStream run `src/worker.ts`. The UI receives lower frequency clock updates. WebGL draws on demand while paused.
6. `src/viewer.ts` handles Three.js, contact shadows, resource disposal, camera presets, orbit, annotation projection and final placement. `src/objects.ts` makes wood grain, metal, handle, skins and cut faces. `src/main.tsx` and `src/style.css` provide the React interface. `src/catalog.ts` maps each method to its principle, teaching size, mistakes, aliases and source. It also controls reverse dish lookup.

## Add an ingredient

1. Add one stable id in produce.ts. Include the prepared dimensions, surface and flesh colors, preparation, structure, dish examples and a reviewed method list. The three dish slots are for large pieces, slices and fine cuts. Override specific combinations in dishes() where needed.
2. Model the actual cross-section or write a dedicated solid builder. Keep the long axis along X and center the mesh near the origin. Verify closure, winding and any intended holes before cutting. Keep native temporary allocations local and delete them after use. Add a shader branch only when it conveys anatomy. Do not substitute a color change for a structural feature.
3. Record the source in RESEARCH.md. Run `npm test` and `npm run bake`. With the dev server running refresh thumbnails, inspect the gallery and replay representative intermediate steps. Rebuild dist before packaging.

## Add a cut

Add a method record, cite the workflow, register only suitable foods and implement the sequence in buildLesson. Use cross for transverse or diagonal cuts, along for longitudinal operations and score for limited-depth slots. Keep results, stock and deliberately removed material distinct. Add invariants for the intended shape, dimensions, inheritance and safety limits. Verify all existing pairings and manually inspect the keyframes. Experimental state must never mutate the standard lesson graph.

## Porting

The Web page is the first client. A native WeChat client can reuse the model specification, cooked files, action graph, pose sampling and catalog. Supply native filesystem and decompression, canvas/context, requestAnimationFrame, label overlays, touch mapping, persistence and Worker adapters. Keep a tiny local first lesson. Measure actual packaging and memory before choosing the rest of the delivery mechanism. See [DECISIONS.md](DECISIONS.md).
