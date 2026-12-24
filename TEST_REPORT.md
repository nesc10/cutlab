# Release verification

Local run on 24 December 2026. Apple Silicon macOS, Node 25.6.1, TypeScript, Vite and Playwright. The local release URL was http://127.0.0.1:4173/. GitHub Pages deployment is configured in `.github/workflows/deploy.yml`.

## Automated checks

|Check|Outcome|
|---|---|
|`npm run build`|Pass. Type checking and all 271 lesson encode/decode comparisons passed. The packaged lesson files total 58,400,016 bytes.|
|`npm test`|286 passed, 0 failed, 0 skipped. 271 pairing cases and fifteen content, URL routing, timing, topology and spacing regressions.|
|`CUTLAB_URL=http://127.0.0.1:4173/ npm run browser`|Chromium 161.0.8219.4 full flow (including URL deep links for lessons and lab mode), WebKit 27.2 and Firefox 162.0.1 smoke checks. The three normal WebGL2 runs recorded zero console and page errors. [Machine-readable results](evidence/browser.json).|
|`node --experimental-strip-types tests/coverage.mjs`|Verified 39 unique library rows in source order and reached all 70 starting forms and 271 lessons through the production picker. Each opened at the first cutting action at 0 and reached the final frame. Tested mobile search and switching among all six gourd entries.|
|`node tests/gallery.mjs`|Rendered 271 final states across 17 image sheets in the development viewer. Inspected the overview and revisited dense arrangements and longitudinal halves.|
|`node scripts/demo.mjs`|Recorded real browser states at fixed sample times. Verified 2,430 H.264 frames at 18 fps, 1360 × 850, 135 seconds, no audio. Inspected a contact sheet of the recording. The recording uses the grouped library, two navigation tabs and the separate starting form control. The thirteen examples use independent playback speeds for review.|

The Vite build warns about the Three.js chunk exceeding 500 kB before compression, a Node module reference in the WASM loader and client directives in Lucide. The loader was exercised in the production browser experiment. The viewer is about 624 kB before gzip. The default lesson is 142,290 bytes. The experiment downloads an additional WASM asset of 476,297 bytes. The compressed data files can be hosted on static HTTP storage.

## Geometric checks

All registered meshes are checked for finite coordinates, positive volume and balanced directed edge incidence. A relative total volume error below 1e-6 includes all offcuts and slot debris. The per-parent tolerance is 1e-5 to account for small slivers. A planar distance tolerance of 0.00005 mm accommodates Float32 coordinates of models with coordinates below 200 mm in magnitude. Each child lies in its correct half-space and the signed cap area must face outward. Angular checks use a dot product threshold of 1e-8. These tests detect open seams, reversed caps and lost volume. They do not constitute an exhaustive self-intersection proof.

|Case|Observed result|
|---|---|
|Carrot rolling|Seven strokes including two trims. Six retained pieces. The largest volume divided by the smallest was 1.0021. A regression checks inherited vertices on the earlier oblique face.|
|Potato rolling|Eight strokes, nine pieces and a maximum to minimum ratio of 1.0039. These ratios demonstrate the numerical placement rule, not expected hand-cut precision.|
|Lotus rounds|All 20 slices kept nine through-holes. The analytical check uses genus, with side-view inspection.|
|Potato dice|Seventeen passes preserve the sheet, strip and dice ancestry. At least one interior box measures 14 mm on all three axes within 0.001 mm. The 159 output solids include small curved edge fragments.|
|Cucumber accordion|The slot extent and stop height are checked. Each remaining mesh has one connected component. A trial with a 10 mm uncut base produced detached fragments, so the demonstrated root clearance is 15 mm.|
|Guided playback|For all 271 lessons the first stroke begins at 0. Its label and hint match the first step. Forward and reverse step boundaries agree with the outline. The last boundary displays the fully arranged result. Chromium checked the carrot sequence at 2.7, 5.4, 8.1, 18.9 and 24.5 seconds including a pause and resume.|
|King oyster|The cap extends beyond the stem. The neck is narrower than the stem. At least one 6 mm longitudinal slice spans over 120 mm. The dice course separates the cap from the stem first.|
|Napa|The detached leaf starts below 15 mm thickness. Whole stock splits in two. Prepared half stock rests flat, with three slots stopping 24 mm before the root. Four 32 mm rows and a 31 mm row separate into 20 portions. The last pass takes a 25 mm root end. The sum of each row's four portions matches that row within 1e-6 relative error. All three slots and the root are accounted for.|
|Peppers|Both whole peppers start closed, including the stem and a sealed inner cavity. The stem-end cut separates a loose core. Its volume plus the wall matches the source side within 1e-6. The open tube and each 6 mm ring have one through-hole. Two longitudinal cuts select one panel before the 5 mm passes. The other panels stay in the offcut ledger. The separately prepared panel matches the isolated panel volume within 1e-6. Pepper dice use a 10 mm pitch in two directions.|
|Winter melon|The single round measures 156 × 28 × 156 mm along X, Y and Z. The first two cuts isolate a sector. Six offcuts include the unused sectors, pith and three rind strips. Every final vertex lies between radii 27 and 73 mm with 0.001 mm tolerance at the inner boundary. The thin slices are 3 mm thick.|
|Whole gourds|The whole route reaches the slice and half volumes within a relative error of 1e-6. The total retained volume agrees across three forms and three cuts for each ingredient. Each dice example includes a 14 mm cube. Whole winter melon also yields five 28 mm rounds plus two ends. The whole pumpkin uses the two outputs of an ellipsoid split to account for the cleaned half and pulp. Verified final chunk heights for all six starts.|
|Other forms|Twelve longitudinal half forms start on their cut face. The prepared half wedge lessons produce four pieces. Whole shiitake and cap-only quartering both yield four pieces with the full cap depth at centre.|
|Green onions|Both whole models start with roots, a white sheath and three hollow leaves. All eight whole-stalk lessons remove the root first. The fine cuts then use 3 mm spacing. Leaf groups can contain multiple rings. For both species, white and green portion volumes add up to the trimmed stalk within 1e-6 relative error.|
|Irregular dice|Yam and zucchini initially failed the positive cut area check when a plane landed between disconnected fragments. Each fragment is now tracked before the next pass. The original signed area assertions and volume tolerances pass.|
|Meat and fish|Six boneless portions and 14 pairings. Checked the 6, 12, 18, 24 and 36 mm pitches according to method, transverse positions, lateral separation and zero discarded pieces.|
|Custom experiments|45°, 90°, 120° and 180° turns yield distinct follow-up volumes. Rejected out-of-range inputs preserve redo. After a first cut at 48 mm with a 45° angle, a 30° plane at 67 mm with a 95° turn grazes the carrot. The exact worker rejects this cut while keeping one successful entry. Changing the position clears the message and re-enables execution. In a separate Chromium replay of this grazing case, moving just the position to 0 mm and pressing Execute recorded cut 2 with the same angle and turn. No undo or redo was used. The baseline course remains unchanged.|

## Interaction and visual checks

Both navigation tabs are visible on desktop and portrait mobile. Chromium checked form selection and reselection in the library, the absence of unnecessary selectors for single-form ingredients and form-specific search. It verified that saved and recent courses restore 南瓜·半个 with 切丁. Reselecting the active carrot, form or experiment tab preserves two manual cuts. Switching to a different starting form in the lab resets the stock and keeps the experiment active. The underlying ingredient list and IDs come from the project catalog in `src/produce.ts`. No model or recipe changes were required.

Chromium tested landmark clicks, play, pause, reset, step, reverse step, knife navigation, speed selection, loop switch, automatic step stopping, time seeking, switching during playback, angle and guidance controls, zoom and reset, isolated pieces, comparison, bookmarks, combined ingredient and method search, alias search, manual cuts, undo and redo. Chromium switched between all three napa preparations, checked the mobile step button, opened king oyster and pepper variants and ran all 14 meat and fish lessons through their results. It also checked grain visibility and preparation guidance. The main production run covered the whole pepper and green onion courses and single-round winter melon courses. It also switched all six gourd forms while keeping the dice method. It checked unobstructed starting views, first-cut overlays and result navigation. Desktop and mobile tests verify the precise 11 potato method labels, a single selected cut and no secondary labels. The library reopens on the napa row even after an excluding search, with the selected leaf still shown in the mobile control. Hovering a different step must leave only the current step highlighted. A separate forced WebGL2 failure displayed a usable text lesson and accepted navigation. WebKit and Firefox checked first render, next cut, keyboard activation and switching to lotus. WebKit used touch input because the headless desktop driver sent a pointer outside the viewport in one release run. Desktop WebKit mouse input remains unverified. No Safari product or mobile-device claims follow from these tests.

|Screen|Evidence|
|---|---|
|Desktop|[1920 × 1080](evidence/viewport-1920x1080.png), [1440 × 900](evidence/viewport-1440x900.png), [1280 × 720](evidence/viewport-1280x720.png)|
|Portrait|[320 × 568](evidence/viewport-320x568.png), [390 × 844](evidence/viewport-390x844.png), [430 × 932](evidence/viewport-430x932.png), [mobile course change](evidence/mobile-dice.png)|
|Landscape|[844 × 390](evidence/viewport-844x390.png)|
|Rolling sequence|[Preview](evidence/roll-preview.png), [cut](evidence/roll-slice.png), [lift](evidence/roll-lift.png), [turn](evidence/roll-rotation.png), [later cuts](evidence/roll-successive.png), [result](evidence/roll-result.png)|
|Other geometry|[Lotus side view](evidence/lotus-holes.png), [potato strips](evidence/potato-sticks.png), [potato dice](evidence/potato-dice.png), [diamond pieces](evidence/diamond.png), [experiment](evidence/experiment.png)|
|Interaction|[Desktop methods](evidence/desktop-methods.png), [mobile methods](evidence/mobile-methods.png), [library position](evidence/mobile-library.png), [hover](evidence/scallion-hover.png), [selection](evidence/scallion-current.png)|
|Peppers|[Whole green pepper](evidence/pepper-whole.png), [core removal](evidence/pepper-core.png), [rings](evidence/pepper-rings.png), [halves](evidence/pepper-halves.png), [red pepper](evidence/whole-彩椒.png)|
|Melon and green onions|[Thick round](evidence/whole-冬瓜.png), [winter melon dice](evidence/winter-dice.png), [scallion](evidence/whole-小葱.png), [spring onion](evidence/whole-大葱.png), [fine cuts](evidence/scallion-rings.png)|
|Gourd forms|[Winter melon mobile](evidence/mobile-冬瓜.png), [pumpkin mobile](evidence/mobile-南瓜.png), [winter melon half round](evidence/冬瓜-半片.png), [pumpkin half](evidence/南瓜-半个.png), [pumpkin slice](evidence/南瓜-单片.png), [gourd results](evidence/gallery-13.jpg)|
|Lab|[Form selector](evidence/lab-forms.png), [Out-of-range position](evidence/experiment-range.png), [grazing attempt](evidence/experiment-graze.png), [direct retry](evidence/experiment-retry.png)|
|Starting stock|[70 entries](evidence/ingredients.png), [rosette](evidence/shanghai.png), [pepper wall](evidence/pepper-wall.png), [pepper strips](evidence/pepper-strips.png)|
|King oyster|[Stock](evidence/king.png), [planks](evidence/king-planks.png)|
|Napa|[Single leaf](evidence/napa-leaf.png), [wide leaf](evidence/napa-pieces.png), [half](evidence/napa-half.png), [released pieces](evidence/napa-half-result.png), [whole](evidence/napa-head.png), [mobile guided mode](evidence/mobile-napa.png)|
|Meat and fish|[Beef](evidence/beef.png), [salmon](evidence/salmon.png)|
|Video|[Thirteen examples](evidence/cutlab.mp4)|

A supplemental [Chromium check](evidence/picker-check.json) compared all 271 displayed button labels with the method names across all 70 preparation entries. For each entry it checked that the picker contains no thumbnails or secondary labels, that exactly one method is selected and that only the first action is highlighted before the result jump. The separate hover regression runs in the main browser suite. The [photo review](reference/README.md) records 38 photographs covering the 33 vegetable ingredients. It is a qualitative shape comparison.

Seven viewport sizes passed automated checks for page width and selected text/control overflow. The images and video live in the shared workspace. The evidence archive includes the input overview and supplemental picker checks. The browser, gallery and demo commands reproduce the main views. The [video review](VIDEO_REVIEW.md) documents 78 sampled references. Geometry checks cover the registered models. Professional kitchen and physical phone validation remain open.

## Performance

A four-second requestAnimationFrame sample at 1440 × 900 during accelerated carrot playback measured 36 callbacks per second and a 36 ms 95th-percentile interval in Chromium with ANGLE SwiftShader. These are callback intervals on a software renderer. They are unsuitable for comparing releases. GPU presentation rate, sustained desktop 60 fps, physical mobile 30 fps, cold network load and long-session memory remain unverified. See [limitations](KNOWN_ISSUES.md).
