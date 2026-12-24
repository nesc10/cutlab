# Release verification

Local run on 24 December 2026. Apple Silicon macOS, Node 25.6.1, TypeScript, Vite and Playwright. The local release URL was http://127.0.0.1:4173/. No public deployment.

## Automated checks

|Check|Outcome|
|---|---|
|`npm run build`|Pass. Type checking and all 190 lesson encode/decode comparisons passed. The packaged lesson files total 45,036,366 bytes.|
|`npm test`|201 passed, 0 failed, 0 skipped in 17.68 seconds. 190 pairing cases and eleven content, timing, topology and spacing regressions.|
|`CUTLAB_URL=http://127.0.0.1:4173/ npm run browser`|Chromium 161.0.8219.4 full flow, WebKit 27.2 and Firefox 162.0.1 smoke checks. The three normal WebGL2 runs recorded zero console and page errors. [Machine-readable results](evidence/browser.json).|
|`node tests/gallery.mjs`|Rendered 190 final states across 12 image sheets in the development viewer. Inspected the overview and revisited dense arrangements and longitudinal halves.|
|`node scripts/demo.mjs`|Recorded real browser states at fixed sample times. Verified 2,124 H.264 frames at 18 fps, 1360 × 850, 118 seconds, no audio. Inspected a contact sheet of the recording. The eleven examples use independent playback speeds for review.|

The Vite build warns about the Three.js chunk exceeding 500 kB before compression, a Node module reference in the WASM loader and client directives in Lucide. The loader was exercised in the production browser experiment. The viewer is about 622 kB before gzip. The default lesson is 142,288 bytes. The experiment downloads an additional WASM asset of 476,297 bytes. The compressed data files can be hosted on static HTTP storage.

## Geometric checks

All registered meshes are checked for finite coordinates, positive volume and balanced directed edge incidence. A relative total volume error below 1e-6 includes all offcuts and slot debris. The per-parent tolerance is 1e-5 to account for small slivers. A planar distance tolerance of 0.00005 mm accommodates Float32 coordinates of models below 200 mm. Each child lies in its correct half-space and the signed cap area must face outward. Angular checks use a dot product threshold of 1e-8. These tests detect open seams, reversed caps and lost volume. They do not constitute an exhaustive self-intersection proof.

|Case|Observed result|
|---|---|
|Carrot rolling|Seven strokes including two trims. Six retained pieces. The largest volume divided by the smallest was 1.0021. A regression checks inherited vertices on the earlier oblique face.|
|Potato rolling|Eight strokes, nine pieces and a maximum to minimum ratio of 1.0039. These ratios demonstrate the numerical placement rule, not expected hand-cut precision.|
|Lotus rounds|All 20 slices kept nine through-holes. The analytical check uses genus, with side-view inspection.|
|Potato dice|Seventeen passes preserve the sheet, strip and dice ancestry. At least one interior box measures 14 mm on all three axes within 0.001 mm. The 159 output solids include small curved edge fragments.|
|Cucumber accordion|The slot extent and stop height are checked. Each remaining mesh has one connected component. A trial with a 10 mm uncut base produced detached fragments, so the demonstrated root clearance is 15 mm.|
|Guided playback|For all 190 lessons the forward and reverse step boundaries agree with the outline. The last boundary displays the fully arranged result. Chromium checked the carrot sequence at 2.4, 5.1, 7.8, 10.5, 21.3 and 26.9 seconds including a pause and resume.|
|King oyster|The cap extends beyond the stem. The neck is narrower than the stem. At least one 6 mm longitudinal slice spans over 120 mm. The dice course separates the cap from the stem first.|
|Napa|The detached leaf starts below 15 mm thickness. Whole stock splits in two. Prepared half stock rests flat, with three slots stopping 24 mm before the root. Four 32 mm rows and a 31 mm row separate into 20 portions. The last pass takes a 25 mm root end. The sum of each row's four portions matches that row within 1e-6 relative error. All three slots and the root are accounted for.|
|Peppers|Both peppers start closed, including the stem and a sealed inner cavity. The stem-end cut separates a loose core. Its volume plus the wall matches the source side within 1e-6. The open tube and each 6 mm ring have one through-hole. Two longitudinal cuts select one panel before the 5 mm passes. The other panels stay in the offcut ledger.|
|Winter melon|The starting disk measures 156 × 28 × 156 mm along X, Y and Z. The first two cuts isolate a sector. Six offcuts include the unused sectors, pith and three rind strips. Every final vertex lies between radii 27 and 73 mm with 0.001 mm tolerance at the inner boundary. The thin slices are 3 mm thick.|
|Green onions|Both models start with roots, a white sheath and three hollow leaves. All eight lessons remove the root first. The fine cuts then use 3 mm spacing. Leaf groups can contain multiple rings.|
|Irregular dice|Yam and zucchini initially failed the positive cut area check when a plane landed between disconnected fragments. Each fragment is now tracked before the next pass. The original signed area assertions and volume tolerances pass.|
|Meat and fish|Six boneless portions and 14 pairings. Checked the 6, 12, 18, 24 and 36 mm pitches according to method, transverse positions, lateral separation and zero discarded pieces.|
|Custom experiments|45°, 90°, 120° and 180° turns yield distinct follow-up volumes. A missed plane is rejected. The baseline course remains unchanged.|

## Interaction and visual checks

Chromium tested landmark clicks, play, pause, reset, step, reverse step, knife navigation, speed selection, loop switch, automatic step stopping, time seeking, switching during playback, angle and guidance controls, zoom and reset, isolated pieces, comparison, bookmarks, combined ingredient and method search, alias search, manual cuts, undo and redo. Chromium switched between all three napa preparations, checked the mobile step button, opened king oyster and pepper variants and ran all 14 meat and fish lessons through their results. It also checked grain visibility and preparation guidance. The production run covered all 19 pepper, winter melon and green onion combinations. It checked unobstructed starting views, first-cut overlays and result navigation. Desktop and mobile tests verify the precise 11 potato method labels, a single selected cut and no secondary labels. The library reopens with the chosen napa preparation visible even after an excluding search. Hovering a different step must leave only the current step highlighted. A separate forced WebGL2 failure displayed a usable text lesson and accepted navigation. WebKit and Firefox checked first render, next cut, keyboard activation and switching to lotus. WebKit used touch input because the headless desktop driver sent a pointer outside the viewport in one release run. Desktop WebKit mouse input remains unverified. No Safari product or mobile-device claims follow from these tests.

|Screen|Evidence|
|---|---|
|Desktop|[1920 × 1080](evidence/viewport-1920x1080.png), [1440 × 900](evidence/viewport-1440x900.png), [1280 × 720](evidence/viewport-1280x720.png)|
|Portrait|[390 × 844](evidence/viewport-390x844.png), [430 × 932](evidence/viewport-430x932.png), [mobile course change](evidence/mobile-dice.png)|
|Landscape|[844 × 390](evidence/viewport-844x390.png)|
|Rolling sequence|[Preview](evidence/roll-preview.png), [cut](evidence/roll-slice.png), [lift](evidence/roll-lift.png), [turn](evidence/roll-rotation.png), [later cuts](evidence/roll-successive.png), [result](evidence/roll-result.png)|
|Other geometry|[Lotus side view](evidence/lotus-holes.png), [potato strips](evidence/potato-sticks.png), [potato dice](evidence/potato-dice.png), [diamond pieces](evidence/diamond.png), [experiment](evidence/experiment.png)|
|Interaction|[Desktop methods](evidence/desktop-methods.png), [mobile methods](evidence/mobile-methods.png), [library position](evidence/mobile-library.png), [hover](evidence/scallion-hover.png), [selection](evidence/scallion-current.png)|
|Peppers|[Whole green pepper](evidence/pepper-whole.png), [core removal](evidence/pepper-core.png), [rings](evidence/pepper-rings.png), [halves](evidence/pepper-halves.png), [red pepper](evidence/whole-彩椒.png)|
|Melon and green onions|[Thick round](evidence/whole-冬瓜.png), [winter melon dice](evidence/winter-dice.png), [scallion](evidence/whole-小葱.png), [spring onion](evidence/whole-大葱.png), [fine cuts](evidence/scallion-rings.png)|
|Starting stock|[41 entries](evidence/ingredients.png), [rosette](evidence/shanghai.png), [pepper wall](evidence/pepper-wall.png), [pepper strips](evidence/pepper-strips.png)|
|King oyster|[Stock](evidence/king.png), [planks](evidence/king-planks.png)|
|Napa|[Single leaf](evidence/napa-leaf.png), [wide leaf](evidence/napa-pieces.png), [half](evidence/napa-half.png), [released pieces](evidence/napa-half-result.png), [whole](evidence/napa-head.png), [mobile guided mode](evidence/mobile-napa.png)|
|Meat and fish|[Beef](evidence/beef.png), [salmon](evidence/salmon.png)|
|Video|[Eleven examples](evidence/cutlab.mp4)|

A supplemental [Chromium check](evidence/picker-check.json) compared all 190 displayed button labels with the method names across all 41 preparation entries. For each entry it checked that the picker contains no thumbnails or secondary labels, that exactly one method is selected, and that hovering the last step leaves only the current step highlighted. The [photo review](reference/README.md) records 38 photographs covering the 33 vegetable ingredients. It is a qualitative shape comparison.

The six requested viewport sizes passed automated checks for page width and selected text/control overflow. The images and video live in the shared workspace. The evidence archive includes the input overview and supplemental picker checks. The browser, gallery and demo commands reproduce the main views. The [video review](VIDEO_REVIEW.md) documents 78 sampled references. Geometry checks cover the registered models. Professional kitchen and physical phone validation remain open.

## Performance

A four-second requestAnimationFrame sample at 1440 × 900 during accelerated carrot playback measured 44 callbacks per second and a 28 ms 95th-percentile interval in Chromium with ANGLE SwiftShader. These are callback intervals on a software renderer. GPU presentation rate, sustained desktop 60 fps, physical mobile 30 fps, cold network load and long-session memory remain unverified. See [limitations](KNOWN_ISSUES.md).
