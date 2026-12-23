# Brand Playground audit

Audited commit `c28f90a`. No application source was changed, and nothing was committed. All line numbers refer to that commit.

**How to read the labels**

| Label | Meaning |
|---|---|
| Confirmed | I reproduced it in a running browser, or proved it with a measurement. |
| Suspected | The code points to it, but I could not run the condition here. |
| Recommendation | A design or product opinion. Reasonable people may disagree. |

Effort is relative size. **S** is a few lines in one place. **M** touches several files or adds one small module. **L** adds a subsystem.

**Contents**

1. [Executive summary](#1-executive-summary)
2. [What was tested, and what was not](#2-what-was-tested-and-what-was-not)
3. [Bug report](#3-bug-report)
4. [Your hypotheses, answered](#4-your-hypotheses-answered)
5. [Performance](#5-performance)
6. [Design and UX](#6-design-and-ux)
7. [Creative quality](#7-creative-quality)
8. [Generator scorecard](#8-generator-scorecard)
9. [Engineering and reliability](#9-engineering-and-reliability)
10. [Product opportunities](#10-product-opportunities)
11. [Improvement backlog](#11-improvement-backlog)
12. [Implementation roadmap](#12-implementation-roadmap)
13. [Testing strategy](#13-testing-strategy)

---

## 1. Executive summary

### Overall assessment

The rendering core is strong. All 23 generators rendered every parameter extreme, every format and every hostile text input without one exception or console error. The same state produced the same pixels every time.

The problems are in the layer around the generators. Opening a tool, undoing an edit, sharing a result and recording a loop each break in ways a normal user will meet in the first ten minutes. Most of the fixes are small. The most serious one is a single CSS property.

### Biggest strengths

- **The generators are stable and repeatable.** 0 exceptions and 0 share-link round-trip failures across 23 tools and 40 random states per tool.
- **The default artwork is good.** Halftone, Bauhaus Grid, Truchet, Long Exposure, Glitch Field and Sunburst look finished on first load.
- **The tool contract is well designed.** One file with a parameter schema produces the controls, the randomizer, the URL state and the exporters (`src/tools/types.ts:88`, `src/tools/index.ts:27`).
- **Untrusted links are handled safely.** I sent 16 malicious or malformed links. None ran script, injected markup or crashed the page.
- **There is no memory leak when switching tools.** Heap was 3.7 MB at the start and 3.7 MB after 48 switches.
- **The visual direction is clear and restrained.** Keep it.

### Biggest weaknesses

- **Clicking the artwork of 14 tools in the gallery does nothing.** This is the main way into the product.
- **History cannot be trusted.** Slider, text, colour and format edits cannot be undone, and Redo can throw away the edit you just made.
- **The interface promises more than it does.** "Reopens this exact result" and "exports match the preview exactly" are both false in common cases.
- **Video export is heavy and fragile.** It peaks near 2 GB for a 12 second square loop and drops half its frames on heavy tools when the preview is playing.
- **There are no tests, no lint and no CI.** Every defect below could return unnoticed.

### Top 10 improvements, in priority order

| # | Improvement | Fixes | Effort |
|---|---|---|---|
| 1 | Make gallery artwork clickable with `pointer-events-none` on the preview's art layer | BUG-01 | S |
| 2 | Make every edit undoable, with one history step per gesture, and clear Redo after an edit | BUG-06 | M |
| 3 | Export the frame on screen: pass the current phase to PNG and SVG | BUG-05 | S |
| 4 | Pause the preview while recording, stop when the tab hides, and add Cancel | BUG-03, BUG-04 | S |
| 5 | Choose readable type colours from the artwork by default | BUG-09 | M |
| 6 | Load a shared link even when that tool is already open, and be honest about images | BUG-07, BUG-08 | S |
| 7 | On phones, start each tool at the top and keep the artwork visible while editing | BUG-10 | M |
| 8 | Let people type numbers without the field rewriting them, and keep shortcuts working after a slider | BUG-11, BUG-12 | S |
| 9 | Replace the frame buffer with WebCodecs. My prototype cut extra memory from 1,954 MB to 314 MB | BUG-02 | L |
| 10 | Add a small registry-driven test suite and CI so new tools are covered automatically | Section 13 | M |

### In plain terms

The art machines work. The doors, the undo button and the save button need repair. Fix items 1 to 8 before adding features. They are mostly small, and they are what makes the tool feel professional.

---

## 2. What was tested, and what was not

### Method

I installed with `npm ci`, then ran `npm run typecheck` and `npm run build`. Both passed. I drove the production build with Playwright and Chromium 159, and I drove the app's own modules in the page for the bulk generator checks. "Blank" means one colour covers more than 98.5 % of the image. "Faint" means the luminance standard deviation is under 8 out of 255.

### Coverage matrix

Every cell is a check that ran. "n/a" means the tool does not have that feature.

- **Params** covers default, minimum, maximum and every option of every parameter, all-minimum, all-maximum, hostile and very long text, Cyrillic, Japanese, and palette edge cases.
- **UI pass** covers every slider, select, switch and text field in all three tabs, 5 formats, every mood, lock, undo, redo and reset in the real interface.
- **Link** compares pixels between the sender and a fresh browser, after three Randomize clicks and a format change. 0 means identical.
- **Random** is blank + faint out of 120 randomizations.
- **PNG** covers 1×, 2× and 4× downloads. The 4× file was checked at 4320 × 7680.
- **Video** is encoded frames out of expected frames, for a 1:1 loop with the preview paused.

| Tool | Params | UI pass | Random | Lock | Link | PNG | SVG + copy | Video | Loop seam |
|---|---|---|---|---|---|---|---|---|---|
| Stipple Cloud | pass | pass | 0 + 0 | holds | 0 | pass | n/a | 360/360 | smooth |
| Glitch Field | pass | pass | 0 + 1 | holds | 0 | pass | pass | 119/120 | smooth, jumps by design |
| Ink Bleed | pass | pass | 0 + 0 | holds | 0 | pass | n/a | 240/240 | smooth |
| Long Exposure | pass | pass | 0 + 0 | holds | 0 | pass | n/a | 240/240 | smooth |
| Line Sweep | pass | pass | 0 + 3 | holds | 0 | pass | pass | 290/300 | smooth |
| Particle Stream | pass | pass | 1 + 28 | holds | 0 | pass | pass | 179/180 | **jumps** (BUG-13) |
| Blur Echo | **NaN** (BUG-31) | pass | 0 + 0 | holds | 0 | pass | pass | 238/240 | smooth |
| Screen Orb | pass | pass | 0 + 7 | holds | 0 | pass | n/a | 300/300 | smooth |
| Photogram | pass | pass | **23 + 5** | holds | 0 | pass | n/a | n/a | n/a |
| Bar Type | pass | pass | 4 + 0 | holds | 0 | pass | pass | 149/150 | smooth |
| Halftone | pass | pass | 0 + 1 | holds | 0 | pass | pass | 180/180 | smooth |
| Mesh Gradient | pass | pass | **7 + 34** | holds | 0 | pass | n/a | 300/300 | smooth |
| Dither | pass | pass | 0 + 1 | holds | 0 | pass | n/a | n/a | n/a |
| Stamp | pass | pass | 0 + 3 | holds | 0 | pass | pass | 359/360 | smooth |
| Bauhaus Grid | blank at all-min | pass | 0 + 0 | holds | 0 | pass | pass | n/a | n/a |
| Flow Field | blank at all-min | pass | 0 + 9 | holds | 0 | pass | pass | 240/240 | smooth |
| Truchet | pass | pass | 0 + 0 | holds | 0 | pass | pass | n/a | n/a |
| Blob | pass | pass | 1 + 12 | holds | 0 | pass | pass | 240/240 | smooth |
| Topography | pass | pass | 0 + 7 | holds | 0 | pass | pass | 297/300 | smooth |
| Type Repeat | blank with empty text | pass | 0 + 0 | holds | 0 | pass | pass | 166/180 | smooth |
| Sunburst | pass | pass | 0 + 0 | holds | 0 | pass | pass | 240/240 | **jumps** when rays do not divide by colours (BUG-14) |
| Wave Lines | pass | pass | 0 + 4 | holds | 0 | pass | pass | 237/240 | smooth |
| Op-Art Rings | blank with a light ink on black in Multiply | pass | 2 + 10 | holds | 0 | pass | pass | 120/120 | **wobbles** (BUG-15) |

Seed repeatability passed for all 23. The same state always gave identical pixels. Twelve of these videos ran three at a time, which explains most counts just under 100 %. Type Repeat's 166 of 180 came from one of those shared runs.

### Limits of this audit

- **Browser.** Only Chromium was available. I did not test Safari, Firefox, iOS or Android. Statements about them are marked Suspected.
- **Hardware.** This was a 4-core Linux container with software rendering and no GPU. Frame rates are lower than on a laptop. JavaScript time and memory are more portable.
- **Phones and tablets.** I emulated viewport, touch and pixel density. I did not use real devices or a real screen reader.
- **Hidden tab.** I simulated it by stalling animation frames for 4 seconds, not by hiding a real window.
- **Design apps.** I did not open exports in Figma or Illustrator.
- **Fonts.** The container has no Georgia or Arial Narrow, so Type Repeat's default face showed as a fallback here.
- **Visual scores.** One reviewer judged 12 random results per tool. Treat them as informed opinion.

---

## 3. Bug report

44 defects. 1 Critical, 11 High, 20 Medium, 12 Low.

### Critical

#### BUG-01. Clicking animated artwork in the gallery does not open the tool

- **Severity** Critical. **Confidence** Confirmed in headless and headed Chromium.
- **Affects** 14 gallery cards (every animated SVG tool) and all three featured pieces.
- **References** `src/components/Preview.tsx:60`, `src/components/Preview.tsx:107`, `src/components/Gallery.tsx:134`, `src/components/Gallery.tsx:172`
- **Reproduce** Open the gallery. Move the mouse over the Halftone artwork. Click it at a normal speed.
- **Expected** Halftone opens.
- **Actual** Nothing happens. Clicking the name below the artwork works.
- **Evidence** Three presses of 90 ms per card, on the artwork unless stated.

| Test | Opened |
|---|---|
| 14 animated SVG cards | 0 of 42 |
| 9 canvas or static cards | 27 of 27 |
| The same 14 cards, clicked on the name (2 presses each) | 28 of 28 |
| Featured strip | 1 of 9 |
| Emulated touch, all cards | 63 of 69 |
| All 23 cards with `pointer-events: none` injected on the art | 69 of 69 |
| Featured strip with the same rule injected | 9 of 9 |

- **Root cause** Hovering starts the animation. Each frame replaces the SVG through `innerHTML`, at up to 30 times a second. The element that received the press is gone before the release, so the browser never fires `click`.
- **Fix** Add `pointer-events-none` to the art wrapper at `src/components/Preview.tsx:107`. The grain and overlay layers already have it (`src/components/Preview.tsx:99`).
- **Effort** S.
- **Regression test** For each tool in the registry, press the card for 90 ms and assert that the route changes.

### High

#### BUG-02. Video export keeps every frame in memory, uncompressed

- **Severity** High. **Confidence** Confirmed for memory. A crash on phones is Suspected.
- **Affects** All 19 animated tools.
- **References** `src/lib/export.ts:111`, `src/lib/export.ts:116`, `src/lib/export.ts:143`
- **Reproduce** Open Stipple Cloud, pick 1:1, export the video loop, and watch process memory.
- **Expected** Memory stays flat during a long export.
- **Actual** Memory climbs with loop length. No desktop run crashed.

| Loop | Frames | Memory before | Peak | Added |
|---|---|---|---|---|
| Stipple Cloud 1:1, 12 s | 360 | 186 MB | 2,140 MB | 1,954 MB |
| Stamp 1:1, 12 s | 360 | 148 MB | 2,129 MB | 1,981 MB |
| Long Exposure 1:1, 8 s | 240 | 214 MB | 1,598 MB | 1,384 MB |
| Halftone 9:16, 6 s | 180 | 202 MB | 952 MB | 750 MB |
| **Prototype, Stipple Cloud, WebCodecs** | 360 | 270 MB | 584 MB | **314 MB** |

- **Root cause** `recordVideo` renders all frames into an `ImageBitmap[]` before recording starts. One 1080 × 1080 frame is 4.7 MB. If anything throws, line 143 never runs and the bitmaps wait for garbage collection.
- **Fix** Encode each frame as it is rendered with `VideoEncoder`, then write the file with a small muxer. Keep the current path as a fallback. The prototype encoded all 360 frames in 17.8 s, against 22.5 s for the shipped path, because it does not play the loop in real time.
- **Effort** L. A muxer is the one new dependency I would accept.
- **Regression test** Export a 12 s loop and assert that the number of live bitmaps never exceeds 8.

#### BUG-03. Recording drops frames when the preview is playing, which is the default

- **Severity** High. **Confidence** Confirmed.
- **Affects** Animated tools, worst for heavy ones.
- **References** `src/lib/export.ts:132`, `src/components/ExportMenu.tsx:74`, `src/components/Studio.tsx:61`
- **Reproduce** Open Flow Field, leave it playing, and export the video loop. Count frames with `ffprobe -count_frames`.
- **Expected** 240 frames.
- **Actual** 114 frames. Pausing first gives 240.

| Tool | Playing | Paused | Render phase, playing and paused |
|---|---|---|---|
| Flow Field | 114 of 240 | 240 of 240 | 25.4 s and 15.5 s |
| Ink Bleed | 183 of 240 | 240 of 240 | 41.1 s and 24.8 s |
| Halftone | 179 of 180 | 180 of 180 | 3.9 s and 3.1 s |

- **Root cause** The preview and the recorder share the main thread. Recording picks frames by wall clock, so a slow frame is skipped.
- **Fix** Pause the preview while an export runs and restore it afterwards. BUG-02's fix removes the real-time dependency completely.
- **Effort** S.
- **Regression test** Record a heavy tool while it plays and assert that at least 98 % of frames are present.

#### BUG-04. Leaving the tab or the tool while recording saves a damaged file as a success

- **Severity** High. **Confidence** Confirmed for leaving the tool. Confirmed by simulation for a hidden tab.
- **Affects** All 19 animated tools.
- **References** `src/lib/export.ts:132`, `src/lib/export.ts:133`, `src/components/ExportMenu.tsx:92`
- **Reproduce** Start a video export. During the second half, click Index.
- **Expected** The export completes correctly, or it stops and says so.
- **Actual** The file still downloads. Leaving the tool gave 62 of 120 frames. A 4 second stall gave 60 of 180 frames and one 4 second freeze. There is no Cancel button, no `onerror` handler and no warning.
- **Root cause** Playback runs on `requestAnimationFrame` against the wall clock. Nothing owns the job, so nothing can stop it.
- **Fix** Pass an `AbortSignal` into `recordVideo`. Abort on unmount and on Cancel. Stop with a clear message if the tab hides. Release bitmaps in `finally`.
- **Effort** S.
- **Regression test** Navigate during recording and assert that no file downloads.

#### BUG-05. PNG and SVG export frame 0, not the frame on screen

- **Severity** High. **Confidence** Confirmed.
- **Affects** PNG, SVG and Copy SVG for all 19 animated tools.
- **References** `src/lib/export.ts:81`, `src/lib/export.ts:18`, `src/lib/export.ts:23`, `src/components/ExportMenu.tsx:71`
- **Reproduce** Open Halftone, wait 3 s, press Pause, then export PNG 1×.
- **Expected** The PNG matches the paused picture.
- **Actual** The PNG shows the first frame. Average difference per channel, out of 255:

| Tool | PNG against paused preview | PNG against frame 0 |
|---|---|---|
| Type Repeat | 47.4 | 3.4 |
| Long Exposure | 45.7 | 1.1 |
| Halftone | 35.6 | 1.5 |
| Topography | 12.1 | 1.9 |
| Line Sweep | 10.3 | 3.9 |
| Glitch Field | 3.3 | 1.7 |

- **Evidence** `audit-evidence/04-paused-preview-vs-exported-png.jpg`
- **Root cause** The phase lives in a ref inside Studio. `ExportMenu` never receives it, and `exportPng` passes a literal 0.
- **Fix** Pass `phaseRef` to `ExportMenu` and a `t` argument to the three export functions. Add the phase to the share link as well.
- **Effort** S.
- **Regression test** Pause at a known phase, export, and compare with a preview rendered at that phase.

#### BUG-06. Manual edits cannot be undone, and Redo can discard them

- **Severity** High. **Confidence** Confirmed.
- **Affects** Every slider, number, text, colour, select, format, type and finish edit.
- **References** `src/components/Studio.tsx:71`, `src/components/Studio.tsx:74`, `src/components/Studio.tsx:99`, `src/components/Studio.tsx:107`
- **Reproduce**
  1. Open Halftone and drag Density. Undo stays disabled.
  2. Press Randomize three times, then Undo twice.
  3. Change Density. Redo is still enabled. Press it.
- **Expected** Undo reverses the slider. Editing after an undo clears Redo.
- **Actual** Undo ignores the edit. Redo jumps to an abandoned result, and the edit disappears.
- **Root cause** `replace` overwrites the current history entry and keeps all later entries.
- **Fix** Store `{ past, present, future }`. Start a new step when a gesture begins, merge changes from the same control into that step, and clear `future` on every edit. A pure reducer keeps this easy to test.
- **Effort** M.
- **Regression test** Unit tests on the reducer for edit, undo, redo, edit after undo, and merging of 50 slider events into one step.

#### BUG-07. A shared link is ignored when that tool is already open

- **Severity** High. **Confidence** Confirmed.
- **Affects** All tools.
- **References** `src/components/Studio.tsx:58`, `src/App.tsx:11`
- **Reproduce** Open Halftone. Paste a Halftone link with seed 222 into the same tab.
- **Expected** Seed 222 loads.
- **Actual** The old artwork stays, with seed 7. The address bar shows the new link, so the page and the URL disagree. The next edit overwrites the link.
- **Root cause** Studio reads the link once, in a `useState` initialiser. Its React key is only the tool id.
- **Fix** When the route data changes and it is not Studio's own write, push the decoded state into history. That also makes the change undoable.
- **Effort** S.
- **Regression test** Change the hash to a second link for the same tool and assert the seed.

#### BUG-08. "Reopens this exact result" is false when an image is used

- **Severity** High. **Confidence** Confirmed.
- **Affects** Dither, Photogram, Long Exposure.
- **References** `src/lib/urlState.ts:21`, `src/components/Studio.tsx:165`, `src/components/ExportMenu.tsx:90`
- **Reproduce** Upload a photo in Dither. Choose Copy link. Open the link in a new tab.
- **Expected** The photo, or a clear statement that photos are not included.
- **Actual** The recipient sees the built-in orb while Source still says Image. A reload loses the image too.
- **Evidence** `audit-evidence/06-image-lost-in-shared-link.jpg`
- **Root cause** Images are dropped from the link on purpose, which is right for privacy. The copy and the empty state do not say so.
- **Fix** When an image is in use, say "Link copied. Your image stays on this device, so it is not included." Show the recipient an "Add an image to complete this" prompt. Later, keep the image in IndexedDB so a reload works.
- **Effort** S for the copy, M for local persistence.
- **Regression test** Copy a link with an image loaded and assert the toast text and the recipient's prompt.

#### BUG-09. Text from the Type layer is invisible on most tools

- **Severity** High. **Confidence** Confirmed.
- **Affects** The Type layer on most tools. Line Sweep and every light default are worst.
- **References** `src/lib/typeLayer.ts:32`, `src/lib/engine.ts:126`
- **Reproduce** Open Halftone. Open Type. Switch on Show type.
- **Expected** Readable text appears.
- **Actual** Pale grey text (`#EDEDED`) sits on a pale background. Median contrast is 1.0:1.
- **Evidence** `audit-evidence/08-type-and-stamp-extremes.jpg`, third picture. 18 tools ship with type off. Switching it on gives a median contrast below 3:1 on 12 of them and at most 1.3:1 on 10. Tools with type on fare badly after Randomize. Text falls below 3:1 in 70 % of Stipple Cloud results, 69 % of Particle Stream, 67 % of Line Sweep and 31 % of Glitch Field and Blur Echo, over 2,000 randomizations each.
- **Root cause** The type colour is fixed. Randomize changes the artwork palette and leaves the type colour alone.
- **Fix** Make "Auto" the default type colour. Auto picks the palette colour, or near-black or near-white, with the best contrast in the text area. A manual pick turns Auto off.
- **Effort** M.
- **Regression test** For each tool, enable type at the default and after 50 randomizations, and assert contrast of at least 4.5:1 against the palette background.

#### BUG-10. On phones, a tool opens scrolled past its artwork

- **Severity** High. **Confidence** Confirmed in emulation at 390 × 664.
- **Affects** Every tool on phones.
- **References** `src/App.tsx:11`, `src/components/Studio.tsx:177`, `src/components/Studio.tsx:468`
- **Reproduce** On a phone-sized screen, scroll the gallery to Truchet and tap it.
- **Expected** The artwork is visible.
- **Actual** The page opens at its bottom edge (scroll 711 of 711). 0 of 342 px of the artwork show. The user sees sliders and a tool menu.
- **Evidence** `audit-evidence/07-mobile-arrival-scroll.jpg`
- **Root cause** Routing swaps the page and keeps the scroll position. The gallery is 13,083 px tall on this screen.
- **Fix** Scroll to the top when a tool opens, and restore the gallery position on Back. Desktop Back already restores it.
- **Effort** S.
- **Regression test** At a phone viewport, open the 17th card and assert that the artwork is inside the viewport.

#### BUG-11. Number fields change what you type while you type it

- **Severity** High. **Confidence** Confirmed.
- **Affects** At least 20 of 139 number fields, wherever the minimum is above 1 and the maximum has two or more digits.
- **References** `src/components/Controls.tsx:70`
- **Reproduce** In Halftone, select the Density value and type `50`.
- **Expected** 50.
- **Actual** 80. The `5` becomes 8, the minimum, and then `0` is added. In Flow Field, typing `800` into Lines gives 2500.
- **Root cause** Each keystroke is clamped and written back into the field.
- **Fix** Keep a local text draft. Clamp and snap to the step on Enter or blur.
- **Effort** S.
- **Regression test** Type `50` into a field with a minimum of 8 and assert 50.

#### BUG-13. Particle Stream's "seamless" loop jumps

- **Severity** High for this tool. **Confidence** Confirmed.
- **Affects** Particle Stream.
- **References** `src/tools/particleStream.ts:133`, `src/tools/particleStream.ts:140`, `src/tools/particleStream.ts:141`
- **Reproduce** Play Particle Stream and watch the loop point, or export its video.
- **Expected** No visible restart.
- **Actual** The change at the loop point is 6.27, against a typical frame-to-frame change of 0.64. A second jump of 6.17 occurs a third of the way through. Random settings gave jumps of 3.8 to 13.6 times normal.
- **Root cause** Jitter is drawn from the random generator inside a loop whose dot count depends on time. When the count changes, every later stream gets different random numbers.
- **Fix** Draw each stream's jitter from its own seeded generator, indexed by dot number, before time is applied. Make path length a multiple of the spacing.
- **Effort** S.
- **Regression test** Assert that the seam change is under 2 times the median frame change for every animated tool. Glitch Field needs an exemption because its jumps are intended.

### Medium

#### BUG-12. Keyboard shortcuts stop after you touch a slider

- **Affects** All tools, keyboard users.
- **Confidence** Confirmed. **References** `src/components/Studio.tsx:54`, `src/components/Studio.tsx:55`
- **Reproduce** Drag any slider, then press `R` or Cmd/Ctrl+Z.
- **Expected** Randomize or Undo should run.
- **Actual** Nothing happens until focus moves elsewhere.
- **Root cause** Every `INPUT` counts as a typing target, including range sliders.
- **Fix** Exclude `type="range"` and `type="color"`. Let sliders keep their own arrow keys.
- **Effort** S. **Test** Focus a slider, press `R`, and assert a new seed.

#### BUG-14. Sunburst's loop jumps when rays do not divide evenly by colours

- **Affects** Sunburst in Cycle mode.
- **Confidence** Confirmed. **References** `src/tools/sunburst.ts:36`
- **Reproduce** Set Rays to 32 with a three-ink palette and Colour set to Cycle. This is the kind of state Randomize makes.
- **Expected** A smooth loop.
- **Actual** The seam change is 17.1 against a normal 5.8. With 30 rays it is 5.7.
- **Root cause** The rotation covers one colour period, which only repeats if the ray count is a multiple of the colour count.
- **Fix** In cycle mode, round the ray count to the nearest multiple, or rotate a full turn when it does not divide.
- **Effort** S. **Test** The seam test from BUG-13 with ray count 32 and three inks.

#### BUG-15. Op-Art Rings shifts by up to 4 px on some frames

- **Affects** Op-Art Rings, preview and exported video.
- **Confidence** Confirmed. **References** `src/tools/rings.ts:47`, `src/lib/svg.ts:11`
- **Reproduce** Play the default loop. Some frames change by 26 against a normal 6.
- **Expected** Rings expand from a fixed centre.
- **Actual** On some frames the centre moves by up to 3.88 px.
- **Evidence** `audit-evidence/03-rings-centre-shift.jpg`. The middle panel is the faulty frame.
- **Root cause** Radius and diameter are rounded separately. When the diameter is 0.01 short, the arc centre moves far along the perpendicular.
- **Fix** Round the radius once and use exactly twice that value for the diameter. I checked this fix and the shift disappears. The same pattern exists at `src/tools/particleStream.ts:114`, where dots are too small for it to show.
- **Effort** S. **Test** Assert that every ring path uses a chord equal to twice its radius.

#### BUG-16. Moods overwrite your format, your text and your locked parameters

- **Affects** The 12 tools with moods.
- **Confidence** Confirmed. **References** `src/components/Studio.tsx:89`, `src/components/Studio.tsx:92`, `src/lib/engine.ts:32`
- **Reproduce** In Line Sweep choose 9:16, set the title to MY CLIENT NAME, lock Palette, and click Blueprint.
- **Expected** The look changes. The format, words and locked palette stay.
- **Actual** Format becomes 16:9, the title becomes "System 04", and the palette changes. "Reset to defaults" then keeps "System 04".
- **Root cause** `stateFromPreset` builds a whole new document from the mood. `applyPreset` keeps only the image and never checks locks.
- **Fix** Treat a mood as a look: parameters, palette and finish. Keep the user's format and text once they have edited them, and respect locks.
- **Effort** S. **Test** Apply each mood with a custom title and a locked palette, and assert both survive.

#### BUG-17. Randomize and moods replace an uploaded photo with a built-in scene

- **Affects** Dither, Photogram, Long Exposure.
- **Confidence** Confirmed. **References** `src/lib/engine.ts:112`, `src/tools/dither.ts:47`, `src/tools/photogram.ts:90`, `src/tools/longExposure.ts:32`
- **Reproduce** Upload a photo in Dither and press Randomize.
- **Expected** New treatments of my photo.
- **Actual** Over 20 presses the photo stayed in 3 for Dither, 8 for Photogram and 11 for Long Exposure. Clicking a mood always switched away from it.
- **Root cause** Source is randomized like any other select. It can also pick Image when there is none, which shows the fallback scene under the wrong label (`src/tools/dither.ts:90`).
- **Fix** Never randomize Source. When an image is present, keep Source on Image. Hide or disable the Image option when there is none.
- **Effort** S. **Test** Load an image, randomize 50 times, and assert Source stays on Image.

#### BUG-18. One failed font request blocks SVG export until the page reloads

- **Affects** SVG export for all 16 SVG tools, and PNG or video export wherever text is drawn.
- **Confidence** Confirmed. **References** `src/lib/fonts.ts:38`, `src/lib/fonts.ts:53`
- **Reproduce** Block one font request, export SVG, restore the network, and export again.
- **Expected** The retry should work.
- **Actual** It fails with "Export failed: Failed to fetch" and sends no new request. PNG and video export for SVG tools and for tools with a type layer use the same function.
- **Root cause** The cache stores the rejected promise. `toDataUrl` also ignores HTTP error codes.
- **Fix** Delete the cache entry on rejection, and check `r.ok`.
- **Effort** S. **Test** Fail the first request, then assert that the second export succeeds.

#### BUG-19. Copied SVG has no fonts, while the downloaded SVG does

- **Affects** Copy SVG on all 16 SVG tools when they contain text.
- **Confidence** Confirmed. Behaviour inside Figma is Suspected. **References** `src/lib/export.ts:23`, `src/lib/export.ts:18`
- **Reproduce** In Line Sweep, download the SVG and copy the SVG code. Compare them.
- **Expected** The same picture.
- **Actual** The download is 65 KB with 2 `@font-face` rules. The copy is 6 KB with none. Without the font installed, letters widen and the label runs outside its box.
- **Evidence** `audit-evidence/05-svg-download-vs-copied-font.jpg`
- **Root cause** `exportSvg` calls `withEmbeddedFonts`. `copySvg` does not.
- **Fix** Embed fonts in both. To my knowledge Figma ignores embedded `@font-face`, so also offer "Text as outlines" for design apps, or name the font to install.
- **Effort** S for parity, M for outlines. **Test** Assert that both strings are equal.

#### BUG-20. Serif and Condensed depend on fonts the viewer may not have

- **Affects** Type Repeat by default. Stamp and Bar Type when Serif or Condensed is chosen.
- **Confidence** Confirmed in code. The visible change on each system is Suspected. **References** `src/lib/svg.ts:54`, `src/lib/svg.ts:56`, `src/tools/typeRepeat.ts:20`
- **Reproduce** Export Type Repeat as SVG and search the file for `@font-face`.
- **Expected** The font travels with the file.
- **Actual** There is no rule for the default face. Serif is Georgia. Condensed is Arial Narrow, then Impact. Neither is embedded. Condensed is Type Repeat's default, so its default look changes by operating system. The README says exports match exactly.
- **Root cause** `FONT_STACKS` names system fonts for these two styles, so there is no file to embed.
- **Fix** Ship one condensed and one serif open-licence web font through the existing `@fontsource` route, loaded only when a tool needs them.
- **Effort** M. **Test** Assert that every family named in an exported SVG has a matching `@font-face`.

#### BUG-21. You cannot remove a palette colour with touch or keyboard

- **Affects** Every tool with a palette.
- **Confidence** Confirmed. Real iOS hover emulation is untested. **References** `src/components/Controls.tsx:229`
- **Reproduce** On a touch device or with Tab, try to remove a colour.
- **Expected** A reachable control.
- **Actual** The button is `display: none` until mouse hover, so it is 0 px wide on touch and can never receive focus. Its `focus-visible:grid` class has no effect.
- **Root cause** The class list starts with `hidden`, and an element that is not displayed cannot take focus.
- **Fix** Keep it in the layout and hide it with opacity. Always show it on touch screens. The lock button already does this.
- **Effort** S. **Test** Tab to the button and activate it with Enter.

#### BUG-22. Arrow keys on Format trigger Undo and Redo

- **Affects** Format, and every segmented control.
- **Confidence** Confirmed. **References** `src/components/Studio.tsx:289`, `src/components/Studio.tsx:296`, `src/components/Studio.tsx:154`, `src/components/Controls.tsx:96`
- **Reproduce** Focus 4:5 in Format and press the left arrow.
- **Expected** The selection moves to 1:1.
- **Actual** History steps back and the format does not move.
- **Root cause** The buttons use `role="radio"` without the arrow-key behaviour that role promises. The page shortcut takes the key.
- **Fix** Build one shared segmented control with roving focus, or use native radio inputs. Ignore page arrow shortcuts when a composite control has focus.
- **Effort** S. **Test** Focus a radio, press the right arrow, and assert that the next option is selected and history is unchanged.

#### BUG-24. Clicking the current tool in the sidebar drops your work from the URL

- **Affects** All tools.
- **Confidence** Confirmed. **References** `src/components/Studio.tsx:200`
- **Reproduce** In Op-Art Rings press Randomize (seed 307597). Click Op-Art Rings in the sidebar. Reload.
- **Expected** The result returns.
- **Actual** The URL becomes `#/t/rings` and the reload shows seed 7.
- **Root cause** The link has no state in it, and Studio ignores same-tool navigation, so it does not write the state back.
- **Fix** Make the current item inert, or route it through the fix for BUG-07.
- **Effort** S. **Test** Click the active item and assert that the hash still has its data.

#### BUG-25. Uploaded photos are kept at full size, once per history entry

- **Affects** Dither, Photogram, Long Exposure.
- **Confidence** Confirmed. **References** `src/components/Controls.tsx:314`, `src/components/Studio.tsx:18`
- **Reproduce** In Dither, upload a 48 MP photo, randomize, replace the photo, and repeat six times.
- **Expected** Memory stays bounded.
- **Actual** It rose 240, 448, 632, 818, 1,002, 1,187, 1,370 MB, about 185 MB per photo. History holds 60 entries. Replacing a photo without randomizing between showed no growth, so normal garbage collection works.
- **Root cause** The bitmap is decoded at full resolution, stored in state, and never closed.
- **Fix** Decode with `resizeWidth` or `resizeHeight` so the long side is at most 4,096 px. Store images in a small map by id, keep only the id in state, and close a bitmap when no history entry uses it.
- **Effort** M. **Test** Upload a large image and assert the stored bitmap size.

#### BUG-26. Choosing the same photo again after Remove does nothing

- **Affects** Dither, Photogram, Long Exposure.
- **Confidence** Cause confirmed. The missing `change` event is standard browser behaviour that my test tool bypasses. **References** `src/components/Controls.tsx:344`
- **Reproduce** Upload `photo.jpg`, press Remove image, and choose `photo.jpg` again.
- **Expected** The photo loads.
- **Actual** The input still holds the old file, so the browser sees no change.
- **Root cause** The file input is never reset.
- **Fix** Set `e.target.value = ''` after reading the file.
- **Effort** S. **Test** Remove an image and assert that the input is empty.

#### BUG-27. SVG logos are refused

- **Affects** Dither, Photogram, Long Exposure.
- **Confidence** Confirmed in Chromium. **References** `src/components/Controls.tsx:314`
- **Reproduce** In Dither, choose an `.svg` logo.
- **Expected** A brand tool should take a logo.
- **Actual** The picker allows it, then shows "Could not read that image."
- **Root cause** `createImageBitmap(file)` does not decode SVG files in Chromium.
- **Fix** Draw SVG files through an `Image` element at a chosen size, then create the bitmap from that.
- **Effort** S. **Test** Upload a small SVG and assert that it renders.

#### BUG-28. Dropping an image outside the small drop area is not caught

- **Affects** Dither, Photogram, Long Exposure.
- **Confidence** Confirmed that the page does not cancel the drag. Leaving the page is the browser's default response and is Suspected here. **References** `src/components/Controls.tsx:323`
- **Reproduce** In Dither, drag a photo onto the artwork instead of the small box.
- **Expected** The photo loads.
- **Actual** Studio does not handle the drag, so the browser is free to open the file in place of the app.
- **Root cause** Only the small label listens for drag events.
- **Fix** Accept drops anywhere in Studio for image tools, and cancel the default everywhere else. Dropping onto the artwork is what people will try first.
- **Effort** S. **Test** Dispatch a drag over the artwork and assert `defaultPrevented`.

#### BUG-32. Large type runs off the canvas

- **Affects** The Type layer on all tools.
- **Confidence** Confirmed. **References** `src/lib/typeLayer.ts:37`, `src/lib/typeLayer.ts:175`, `src/lib/typeLayer.ts:184`, `src/lib/typeLayer.ts:27`
- **Reproduce** In Halftone 1:1, switch on type, set the title to "Internationalisation", and set Size to 6.
- **Expected** The text stays on the artwork.
- **Actual** The title starts 1,743 px above a 660 px canvas and ends 1,082 px past its right edge. The label is cut too. At Size 3 the title is already off the top.
- **Root cause** Words longer than the column never break, the label never wraps, and the block grows upward without a limit.
- **Fix** Shrink to fit: measure the block and scale it down when it exceeds the safe area. Keep the slider as the maximum size.
- **Effort** M. **Test** For every layout, format and size, assert that all text boxes sit inside the canvas.

#### BUG-36. The app calls Google on every visit, which contradicts its privacy claim

- **Affects** Every page.
- **Confidence** Confirmed. **References** `index.html:10`, `index.html:12`, `src/components/Gallery.tsx:204`
- **Reproduce** Open the site with the Network panel visible.
- **Expected** Requests go only to the site.
- **Actual** Each load requests `fonts.googleapis.com` and `fonts.gstatic.com` for the Geist interface font. That sends the visitor's IP address to Google. The page says "Runs in your browser. Nothing is uploaded." The README says the only fonts are self-hosted. No artwork or photo is sent.
- **Root cause** `index.html` loads the interface font from Google.
- **Fix** Self-host Geist with `@fontsource-variable/geist` and delete the three links.
- **Effort** S. **Test** Assert that a full session makes no request to another origin.

#### BUG-38. Small grey text misses the contrast standard

- **Affects** Studio sidebar and Export menu.
- **Confidence** Confirmed with axe-core. **References** `src/components/Studio.tsx:204`, `src/index.css:13`, `src/components/ExportMenu.tsx:136`
- **Reproduce** Run axe on any Studio page, then with the Export menu open.
- **Expected** At least 4.5:1.
- **Actual** Sidebar numbers are 2.88:1 because `opacity-70` dims an already dim grey. That is 22 elements on every Studio page. Export menu titles and hints are 4.44:1. WCAG AA asks for 4.5:1. The gallery had no axe violations.
- **Root cause** An opacity is stacked on a colour that only just passes at full strength.
- **Fix** Remove `opacity-70`. Lift `--color-ink-3` from `#7c7c83` to about `#8a8a92`.
- **Effort** S. **Test** Run axe on the gallery, each Studio tab and the open export menu.

#### BUG-40. Featured pieces keep animating when they are off screen

- **Affects** Gallery.
- **Confidence** Confirmed. **References** `src/components/Preview.tsx:35`, `src/components/Preview.tsx:85`, `src/components/Gallery.tsx:172`
- **Reproduce** Scroll the gallery to the bottom and record a performance profile.
- **Expected** An idle page does no work.
- **Actual** The three hero previews use 42 % of the main thread at the top of the page and 22 % at the bottom, where nobody can see them.
- **Root cause** The `IntersectionObserver` disconnects after the first sighting, and the featured pieces do not use it.
- **Fix** Keep observing, and stop the loop when the preview leaves the viewport.
- **Effort** S. **Test** Scroll to the bottom and assert that no preview redraws for one second.

#### BUG-41. PNG 4× adds no detail for three canvas tools

- **Affects** Long Exposure, Ink Bleed, Photogram.
- **Confidence** Confirmed for the internal limits, and for 2× against 1×. **References** `src/tools/longExposure.ts:68`, `src/tools/inkBleed.ts:265`, `src/tools/photogram.ts:130`
- **Reproduce** Export Ink Bleed at 1× and 4×, and compare a close crop.
- **Expected** 4× shows finer detail.
- **Actual** Long Exposure works at 540 px on the long side, Ink Bleed at 720 px and Photogram at half of the 1× size. Larger exports stretch that picture. In a close crop, 2× and 1× differ by 0.35, 0 and 0.02. An uploaded photo in Long Exposure is reduced to 540 px. The soft styles hide this at 1×. It shows in print.
- **Root cause** Fixed working sizes keep the live preview fast, and exports reuse them.
- **Fix** Tie the working size to export scale with a sensible cap. Until then, hide 4× for these tools or say "Soft at this size".
- **Effort** M. **Test** Assert that the working size grows with export scale.

### Low

#### BUG-23. Shortcuts run behind the open Export menu, and focus is lost afterwards

- **Affects** Export menu, keyboard users.
- **Confidence** Confirmed. **References** `src/components/ExportMenu.tsx:93`, `src/components/Studio.tsx:137`
- **Reproduce** Open Export and press `R`. Then open it again and choose Copy link.
- **Expected** `R` does nothing while the menu is open, and focus returns to Export. **Actual** The artwork randomizes behind the menu. Focus lands on the page body after an item runs.
- **Root cause** The page shortcut does not know a menu is open. `run` closes the menu without restoring focus.
- **Fix** Ignore page shortcuts while a menu is open. Return focus to the Export button.
- **Effort** S. **Test** Open the menu, press `R`, assert the seed is unchanged.

#### BUG-29. Different formats export under the same filename

- **Affects** All downloads.
- **Confidence** Confirmed. **References** `src/lib/export.ts:16`
- **Reproduce** In Halftone, export PNG 1× in 1:1 and then in 9:16.
- **Expected** Two clear names. **Actual** Both are `halftone-7.png`.
- **Root cause** The name uses only the tool and seed.
- **Fix** Add the format, for example `halftone-7-9x16.png`.
- **Effort** S. **Test** Assert two formats give two names.

#### BUG-30. Seed does nothing in five tools

- **Affects** Screen Orb, Blur Echo, Stamp, default Sunburst, Bar Type stripes.
- **Confidence** Confirmed, difference is 0. **References** `src/tools/screenOrb.ts:54`, `src/tools/blurEcho.ts:50`, `src/tools/barType.ts:47`, `src/tools/sunburst.ts:40`, `src/components/Studio.tsx:224`
- **Reproduce** Open Screen Orb and press New seed.
- **Expected** The artwork changes. **Actual** The pixel difference is 0. Only finish grain, if switched on, moves.
- **Root cause** These tools never read the random generator in that mode.
- **Fix** Give the seed something useful to vary, or declare `usesSeed: false` and hide the control.
- **Effort** S. **Test** Assert that two seeds differ, or that the tool opts out.

#### BUG-31. Fractional Strips breaks Blur Echo

- **Affects** Blur Echo.
- **Confidence** Confirmed. **References** `src/tools/blurEcho.ts:90`, `src/lib/engine.ts:66`
- **Reproduce** Type `7.5` into Strips, or open a link with that value.
- **Expected** The value snaps to 7 or 9. **Actual** The SVG contains `width="NaN"`. The field shows 8 while the state holds 7.5.
- **Root cause** `sanitizeValues` clamps numbers but does not snap them to the step.
- **Fix** Snap in `sanitizeValues` and in the number field.
- **Effort** S. **Test** Feed fractional values to every integer parameter.

#### BUG-33. Weight does nothing with the Mono typeface

- **Affects** Type layer, all tools.
- **Confidence** Confirmed. **References** `src/lib/typeLayer.ts:101`
- **Reproduce** Turn on type, choose Mono, and change Weight.
- **Expected** The text gets lighter or heavier. **Actual** Two renders at different weights were byte-identical.
- **Root cause** The weight is fixed at 400 for Mono, although heavier files are already downloaded.
- **Fix** Use the chosen weight.
- **Effort** S. **Test** Assert that 400 and 700 differ.

#### BUG-34. Stamp text overlaps and large scallops are cropped

- **Affects** Stamp.
- **Confidence** Confirmed. **References** `src/tools/stamp.ts:107`, `src/tools/stamp.ts:23`
- **Reproduce** Use a 54-character ring text at Text size 0.16. Separately, choose Scallop, 12 points, Badge size 0.95.
- **Expected** Letters stay readable and the badge stays on the canvas. **Actual** Letters collide. The scallops are cut on all four sides.
- **Root cause** `textLength` squeezes long text into the ring. The scallop bulge is added outside the radius.
- **Fix** Shrink the text until it fits. Reduce the radius by the bulge.
- **Effort** S. **Test** Assert that natural text length fits the ring.

#### BUG-35. Some valid settings give an empty image

- **Affects** Op-Art Rings, Type Repeat.
- **Confidence** Confirmed. **References** `src/tools/rings.ts:19`, `src/tools/typeRepeat.ts:45`
- **Reproduce** In Rings, use a black and white palette with Multiply. In Type Repeat, clear the text.
- **Expected** Something is visible. **Actual** One flat colour.
- **Root cause** Multiply on black stays black. Type Repeat falls back to a space.
- **Fix** Switch Multiply to Screen when the background is dark. Fall back to the default word, as Bar Type does.
- **Effort** S. **Test** Extend the matrix test.

#### BUG-37. The video menu says WebM even when the file is MP4

- **Affects** All animated tools in browsers without WebM recording.
- **Confidence** Confirmed with a stub. Safari itself is Suspected. **References** `src/components/ExportMenu.tsx:80`, `src/lib/export.ts:91`
- **Reproduce** Limit `MediaRecorder` support to MP4, open Export, and record.
- **Expected** The label matches the file. **Actual** The menu says "8s seamless WebM" and the file is `sunburst-7.mp4`.
- **Root cause** The hint is fixed text.
- **Fix** Ask `pickMime` for the label.
- **Effort** S. **Test** Stub support and assert the hint.

#### BUG-39. Broken links fail without a message

- **Affects** All shared links.
- **Confidence** Confirmed. **References** `src/App.tsx:13`, `src/lib/urlState.ts:45`
- **Reproduce** Open `#/t/nope`, then `#/t/rings?d=!!!garbage`.
- **Expected** A short explanation. **Actual** The first shows the gallery. The second shows default artwork.
- **Root cause** Both fallbacks are silent.
- **Fix** Show a toast: "That link could not be read."
- **Effort** S. **Test** Open a bad link and assert the toast.

#### BUG-42. Mesh Gradient grain changes with export size

- **Affects** Mesh Gradient.
- **Confidence** Confirmed. **References** `src/lib/grain.ts:27`, `src/tools/meshGradient.ts:56`
- **Reproduce** Export at 1× and 2× and compare a close crop.
- **Expected** The same grain, only sharper. **Actual** The grain is finer at 2×.
- **Root cause** `applyGrain` works per device pixel.
- **Fix** Use the shared finish grain, which scales correctly.
- **Effort** S. **Test** Compare 1× and 2× at one size.

#### BUG-43. "Condensed" is cut off in Stamp

- **Affects** Stamp, at 1440 px.
- **Confidence** Confirmed. **References** `src/components/Controls.tsx:106`
- **Reproduce** Open Stamp and look at Typeface.
- **Expected** The full word. **Actual** "Conde..."
- **Root cause** The segmented style is used when labels total 26 characters or fewer, whatever their width.
- **Fix** Lower that limit, or use the select.
- **Effort** S. **Test** Assert that no label overflows.

#### BUG-44. Text outside Latin uses whatever font the device has

- **Affects** Type layer, Stamp, Type Repeat, Bar Type.
- **Confidence** Confirmed that glyphs fall back. Differences between devices are Suspected. **References** `src/lib/fonts.ts:6`, `src/lib/typeLayer.ts:18`, `src/tools/stamp.ts:54`
- **Reproduce** Type Cyrillic or Japanese text, or use the default ■ caption or ✦ ring text.
- **Expected** The same letters on every device. **Actual** The characters fall back to a system font.
- **Root cause** Only Latin font files are bundled.
- **Fix** Draw the symbols as paths. Load extra subsets when the text needs them.
- **Effort** M. **Test** Assert that default captions use covered glyphs only.

---

## 4. Your hypotheses, answered

| Hypothesis | Answer |
|---|---|
| Video buffers every frame and may crash on long loops | True. 12 s at 1:1 adds 1,954 MB. It did not crash on this machine. A crash on phones is likely but untested. BUG-02 |
| PNG shows phase 0, not the paused frame | True, and SVG does the same. BUG-05 |
| Copied SVG and downloaded SVG treat fonts differently | True. BUG-19 |
| Images are left out of links that promise the exact result | True. BUG-08 |
| Manual edits and Redo are unreliable | True on both counts. BUG-06 |
| Moving between links for one tool fails to restore state | True. BUG-07. Back and Forward between different tools work. |
| Images and interrupted exports leak | Partly. Photos accumulate through history (BUG-25). Switching tools does not leak. Interrupted exports keep running (BUG-04). |
| Format labels may not match the file | True when only MP4 is available. BUG-37 |

---

## 5. Performance

### Page load

| Measure | Desktop, local | Phone size, 1.6 Mbps, 150 ms, 4× slower CPU |
|---|---|---|
| First contentful paint | 628 ms | 2,480 to 2,620 ms |
| Largest contentful paint | 628 ms | 2,912 ms |
| Layout shift | 0 | 0 |
| Total blocking time | 1 ms | 122 ms |

The build is one 380 KB script (125 KB gzip), 33 KB of CSS and nine font files of about 21 to 23 KB each. The script size is fine. Splitting it per tool would add work for little gain.

**Fonts hold back the first paint.** `src/main.tsx:8` waits up to 2.5 s for all nine artwork fonts before React renders. With the fonts blocked, first paint fell from about 2,480 ms to 1,250 ms on the slow profile. Render the page at once, then redraw tools that use text when the fonts arrive.

### Live preview

Measured at 1440 × 900 over 1.8 s, preview playing. "Busy" is the share of main-thread time. Slider delay is the median time from input to the next painted frame.

| Tool | FPS | Busy | Slider | Slider, 4× slower CPU |
|---|---|---|---|---|
| Flow Field | **19** | 45 % | 109 ms | 201 ms |
| Ink Bleed | **38** | **99 %** | 67 ms | **319 ms** |
| Screen Orb | **42** | **98 %** | 32 ms | 122 ms |
| Long Exposure | **47** | **98 %** | 102 ms | **267 ms** |
| Halftone | 50 | 18 % | 44 ms | 46 ms |
| Topography | 54 | 36 % | 50 ms | 65 ms |
| Particle Stream | 54 | 26 % | 52 ms | 68 ms |
| Mesh Gradient | 60 | 80 % | 18 ms | 62 ms |
| Stipple Cloud | 60 | 47 % | 32 ms | 96 ms |
| Glitch Field | 60 | 25 % | 52 ms | 61 ms |
| Photogram | static | n/a | 39 ms | 136 ms |
| The other 12 | 59 to 61, or static | 5 to 16 % | 17 to 48 ms | 17 to 55 ms |

SVG previews are capped at 30 drawings a second, so 60 FPS here means the page stays free, not that the art redraws 60 times. Flow Field's low rate comes from painting. Its script share is 38 %, and a GPU will help. Mesh Gradient's 80 % is mostly software blur and will also fall on a GPU.

### Hot spots and fixes

- **Three-dimensional noise creates garbage on every call.** `src/lib/noise.ts:97` builds a nested array each time. Writing the four corners out gave identical output and ran 2.6 times faster, 122 to 128 ms against 322 to 361 ms for 3 million calls. Seven tools use it, including Flow Field, Topography and Halftone. This is the best small optimisation in the project.
- **Glitch Field rebuilds its layout on every frame.** See `src/tools/glitchField.ts:744`. Cache `build` by state and animate `frame` only.
- **Ink Bleed, Long Exposure and Screen Orb fill the main thread.** Move their pixel loops to a worker with `OffscreenCanvas`. Do this after the noise fix, and only for these three.
- **Heavy SVG.** Flow Field reaches 4.1 MB at its maximum settings. Topography reached 2.5 MB after a few random clicks. Join short segments into single paths and round to one decimal.

### Exports

| Tool, PNG 4× (7680 × 4320) | Time | File | Peak memory | Longest freeze |
|---|---|---|---|---|
| Halftone | 0.7 s | 3.1 MB | 353 MB | 126 ms |
| Flow Field | 1.5 s | 6.4 MB | 415 MB | 196 ms |
| Stipple Cloud | 2.8 s | 25.1 MB | 885 MB | 980 ms |
| Long Exposure | 9.2 s | 42.4 MB | 708 MB | 1,233 ms |

These ran beside another test, so times are upper estimates. A second Long Exposure run in 9:16 took 3.2 s. 4× is 33 megapixels. To my knowledge iOS Safari limits a canvas to about 16.7 megapixels, so 4× may fail there. Suspected.

Rendering a video takes longer than its length for heavy tools. Long Exposure needed 52.7 s to prepare an 8 s loop.

---

## 6. Design and UX

### What works

- The artwork is the brightest thing on every screen. The dark room idea is consistent and gives instant hierarchy.
- The type scale is quiet and regular: 28 to 44 px for the title, 13 to 15 px for reading, 12 px for labels.
- The export menu states pixel sizes and groups formats clearly.
- Reduced motion is respected. The gallery stays still and Studio starts paused.
- Settings tabs respond to arrow keys correctly.
- There was no sideways scrolling at 390 or 820 px.

### Findings

These are recommendations unless a bug is named.

| Area | Finding | Recommendation | Why |
|---|---|---|---|
| Mobile editing | The first slider and the artwork are never on screen together. 0 of 342 px were visible at the first slider. | Pin the artwork at the top at about 40 % of the height, and scroll the controls under it. | Seeing the effect is the whole point of a slider. |
| Mobile tool switch | The switcher is below every control. | Put it in the header, where the tool name is. | Navigation belongs with the title. |
| Gallery length | 13,083 px on a phone, almost 20 screens. | Use two columns of small cards on phones, with names only. | It halves the scroll and still shows the art. |
| Touch targets | 44 of 49 controls are under 44 px tall, and 11 are under 24 px in one direction. Sliders are 18 px tall. | On touch screens give rows 44 px and slider hit areas at least 32 px. Keep the visual size. | WCAG 2.2 asks for 24 px. Apple suggests 44 px. |
| Input text size | Fields use 12.5 to 14 px. iOS zooms the page for fields under 16 px (Suspected here). | Use 16 px on touch screens only. | It stops the jump without changing desktop. |
| Undo and Redo | They sit far left, dim, at 14 px. | Move them beside Randomize. | They belong to one loop: try, go back, try again. |
| Shortcuts | They are only listed in the gallery footer. | Show the key in each button's tooltip, and open a small list with `?`. Linear does this well. | People learn shortcuts where they use them. |
| Moods | There is no sign of which mood is active, and 11 tools have none. | Mark the active chip, clear it on edit, and give each tool three moods. | Moods are the fastest route to a good result. |
| Lock buttons | Hidden until hover on desktop. | Show a faint lock at all times. | Locks make Randomize useful, so people must find them. |
| Keyboard reach | Randomize is the 27th Tab stop. Studio has no skip link. The gallery has one. | Add "Skip to artwork controls". | It helps anyone not using a mouse. |
| Tab panels | `src/components/Studio.tsx:260` points to panels that are not in the page. | Render all three and hide two. | Screen readers can then follow the link. |
| Export feedback | Progress replaces the button label. Nothing can be cancelled. | Show a slim progress bar with Cancel. | A 60 second wait needs an exit. |
| Page changes | Focus does not move when a tool opens. | Move focus to the tool title. | Screen readers then announce the new page. |

### Typography and spacing

- **Interface** Geist 400 and 500, self-hosted. Use Geist Mono for the numbers, such as seed and pixel size, so digits line up.
- **Artwork** Inter Tight and JetBrains Mono as now. Add one condensed face, such as Barlow Condensed, and one serif, such as Instrument Serif. All are open licence.
- **Pairings worth making presets** Instrument Serif title with a JetBrains Mono caption for an editorial look. Barlow Condensed title with Inter Tight body for posters.
- **Spacing** Keep the 4 px base. Use 8 px between a label and its control, 20 px between controls and 32 px between groups. Today every parameter sits in one flat list with no groups.
- **Panel order** Format, Palette, main parameters, then Seed and advanced ones. Palette changes the result most, so it should not sit below Seed.

---

## 7. Creative quality

### Is the output good enough for professional work?

The defaults are. Most tools make at least one image I would use as a brand texture. Randomize is less reliable.

**About 63 % of random results looked usable to me**, 175 of 276. That is one person's judgement on 12 samples per tool. The blank and faint counts are measured.

| Reliable, 10 or more of 12 | Middle, 7 to 9 | Weak, 6 or fewer |
|---|---|---|
| Halftone 11, Truchet 11, Dither 10, Bauhaus 10, Sunburst 10 | Ink Bleed 9, Long Exposure 9, Stipple Cloud 8, Glitch Field 8, Line Sweep 8, Blur Echo 8, Flow Field 8, Type Repeat 8, Blob 7, Waves 7 | Screen Orb 6, Bar Type 6, Topography 6, Particle Stream 5, Photogram 5, Mesh Gradient 5, Stamp 5, Rings 5 |

### Why Randomize misses

1. **Palettes are picked without looking at contrast** (`src/lib/engine.ts:118`). Nine of the 39 palettes have less than 3:1 between the background and the first ink. Dusk Tide and Peach Fuzz are 1.8:1. Line-based tools fade out.
2. **Blend modes wash out.** Mesh Gradient was blank or faint in 41 of 120 results, mainly from Multiply and Screen (`src/tools/meshGradient.ts:22`).
3. **Threshold tools go flat.** Photogram was blank or faint in 28 of 120, when threshold and brightness disagree.
4. **Hidden parameters are randomized too**, so a later edit can reveal odd values.

**Best long-term fix.** Add an optional `accept(stats)` rule to the engine. After Randomize, draw a 64 px thumbnail, reject blank or faint results, and retry up to five times. Let each tool state the contrast it needs between palette roles. One change then improves every tool, including future ones.

### Notes by theme

- **Third-party campaign copy ships as the default.** The first two tools open with "new agent, same project". Glitch Field has a mark option called Hypher (`src/tools/glitchField.ts:690`, `src/lib/marks.ts:3`, `src/tools/stippleCloud.ts:339`). A new visitor will read this as someone else's advert. Move it to one named mood and use neutral copy.
- **Headlines hit the artwork outside 16:9.** Stipple Cloud in 1:1 and Glitch Field in 1:1, 4:5 and 9:16 run text into the busiest area. The clear zone is sized for landscape.
- **3:1 is an afterthought.** Blob, Stamp, Bar Type and Blur Echo leave most of the banner empty. Repeat or scale the subject for wide formats.
- **Truchet promises "endlessly repeatable" patterns** (`src/tools/truchet.ts:8`), but the edges do not tile. A real seamless tile export would be a valuable feature for brand work.
- **Near-identical moods.** Capture and Retain in Stipple Cloud differ by 5.2 out of 255. Merge them or push them apart.
- **Motion is mostly thoughtful.** Halftone, Long Exposure and Blur Echo feel intended. Sunburst only spins.
- **Where more control would pay off.** Mesh Gradient needs draggable colour points. Stamp needs separate top and bottom text. Bauhaus Grid needs a shape picker. Rings needs positioned centres.
- **Where less control would help.** Stipple Cloud has 19 parameters. Put half under Advanced.

---

## 8. Generator scorecard

Scores are out of 10. They cover each tool's own behaviour. Shared problems such as BUG-01, BUG-02 and BUG-05 are not counted again in every row. Visual scores are my opinion. Performance scores follow the tables in section 5.

| Tool | Function | Visual | Speed | Usability | Export | Justification |
|---|---|---|---|---|---|---|
| Stipple Cloud | 8 | 9 | 6 | 5 | 8 | Striking galaxy. 19 parameters, look-alike moods, borrowed copy. Text unreadable in 70 % of random results. PNG 4× freezes for 1 s. |
| Glitch Field | 8 | 9 | 7 | 6 | 9 | Strong and distinct. Rebuilds each frame. Headline collides outside 16:9. Default mark belongs to another brand. |
| Ink Bleed | 8 | 9 | 3 | 8 | 6 | Rich, printed feel. Uses 99 % of the main thread. Exports stretch a 720 px picture. |
| Long Exposure | 7 | 9 | 3 | 7 | 5 | Best texture in the set. Works at 540 px, so photos lose detail. 53 s to prepare an 8 s video. |
| Line Sweep | 9 | 8 | 9 | 7 | 9 | Fast and clean. Pale text over pale lines at 2.5:1. |
| Particle Stream | 5 | 7 | 7 | 6 | 4 | The loop jumps twice. A quarter of random results are too faint. |
| Blur Echo | 7 | 8 | 9 | 6 | 8 | Elegant default. Seed does nothing. NaN with fractional strips. |
| Screen Orb | 7 | 7 | 4 | 6 | 7 | Nice print texture. Seed does nothing. Many palettes turn murky. 98 % of the main thread. |
| Photogram | 6 | 7 | 6 | 5 | 6 | Good idea and good moods. 19 % of random results are blank. Works at half resolution. |
| Bar Type | 7 | 7 | 9 | 6 | 9 | Clear concept. Some letters are hard to read, the ® floats away, and Seed does nothing in the default mode. |
| Halftone | 9 | 9 | 8 | 9 | 9 | The model for the rest. Meaningful ranges and reliable results. Needs moods. |
| Mesh Gradient | 8 | 6 | 6 | 6 | 7 | Common result, and a third of random ones wash out. No direct control of points. |
| Dither | 7 | 9 | 9 | 6 | 9 | Crisp and very usable. Randomize drops the user's photo 17 times in 20. |
| Stamp | 7 | 7 | 9 | 6 | 7 | Good default. Long text overlaps, scallops crop, Seed does nothing. |
| Bauhaus Grid | 9 | 9 | 9 | 8 | 9 | Confident and consistent. Would gain from motion and a shape picker. |
| Flow Field | 8 | 8 | 4 | 7 | 6 | Beautiful lines. 19 FPS here and up to 4.1 MB of SVG. Loses half its video frames while playing. |
| Truchet | 8 | 9 | 10 | 8 | 8 | Reliable and fast. Does not tile, although it says so. |
| Blob | 8 | 6 | 9 | 7 | 9 | Works well but looks generic. Faint in 13 of 120. No moods. |
| Topography | 8 | 7 | 6 | 7 | 7 | Believable maps. Faint with soft palettes. Heavy SVG. |
| Type Repeat | 6 | 8 | 9 | 7 | 5 | Punchy. The default font depends on the computer. Blank with no text. |
| Sunburst | 7 | 8 | 9 | 8 | 6 | Bold and dependable. The loop jumps with some ray counts. |
| Wave Lines | 8 | 8 | 9 | 7 | 8 | Recognisable and tidy. Collapses to a small peak at high margin and height. |
| Op-Art Rings | 6 | 7 | 10 | 6 | 6 | Real op-art energy. The centre shifts on some frames. Blank with a light ink on black in Multiply. |

---

## 9. Engineering and reliability

**Good**

- TypeScript passes in strict use, with no `any` casts, ignore comments or TODOs in `src`.
- Only React and two font packages ship at runtime.
- Text is escaped before it enters SVG, and link values are checked against the schema (`src/lib/engine.ts:59`).
- Tool files are independent. Adding one takes a file and one line.

**Needs work**

| Topic | Finding | Recommendation |
|---|---|---|
| History | State logic is spread over `useState` callbacks in a 504-line component. | Move document state to one pure reducer in `src/lib/history.ts`. |
| Export jobs | An export is a loose promise. Nothing can cancel it. | One export job at a time, with an `AbortSignal` and a status. |
| Seed honesty | A tool cannot say it ignores the seed. | Add `usesSeed?: false` to `BaseTool` (`src/tools/types.ts:88`). |
| Loop rules | "Seamless" is a comment, not a check. | Test it for every tool in the registry. |
| Error boundary | There is none. An exception in a tool would blank the page. I could not trigger one. | Wrap the preview and offer Reset. |
| Random ids | `src/lib/engine.ts:144` uses a counter, so two exports of one state differ as text. | Derive ids from tool and seed. |
| Module caches | Ink Bleed, Stipple Cloud and Photogram keep their last buffers. Text rasters keep up to 40 (`src/lib/measure.ts:53`). | Accept for now. Release them after a 4× export. |
| Dependencies | `npm audit` reports two development-only advisories: vite (critical group) and source-map-js (high). Neither ships to users. `npm audit fix` resolves both. | Update now, then monthly. |
| Checks | No tests, lint, format check or CI. | See section 13. |

**README claims that are not accurate**

| Claim | Reality |
|---|---|
| "every result is a shareable link" | Not with an uploaded image. |
| "exports match the preview exactly" | Not when paused, not with Serif or Condensed, and not for Mesh Gradient grain at 2× or more. |
| "Every tool supports ... SVG" | Seven canvas tools export PNG only. The table above it is correct. |
| "seamless video loops (WebM)" | Three loops have visible faults. The file may be MP4. |
| "History: step back and forward through results" | Results yes, edits no. It should say so until BUG-06 is fixed. |

---

## 10. Product opportunities

I judged each idea against the current promise: small, private, no account.

| Idea | Verdict | Reason |
|---|---|---|
| Save results on this device | **Build** | The biggest gap. People lose good results today. Store the link state and a thumbnail in IndexedDB. |
| Contact sheet: 12 variations at once | **Build** | It turns Randomize from a slot machine into a choice. The renderer already works at thumbnail size. |
| Custom palettes and paste from hex | **Build** | Brand work starts from brand colours. Accept a pasted list and keep it across tools. |
| Export all five formats at once | **Build** | It is the usual social media task. Needs BUG-29 first. |
| Seamless tile export | **Build** | Truchet, Halftone and Bauhaus are nearly there. Few free tools do it well. |
| Outlined text in SVG | **Build** | It fixes font trouble in design apps. |
| Logo and SVG input | **Build** | See BUG-27. It makes image tools useful for brands. |
| Fullscreen preview, `F` | **Build** | Small, and good for presenting. |
| Phase slider and loop speed | **Build** | Needed to choose a still frame after BUG-05. |
| Seed list | **Skip** | Saved results cover it. |
| GIF export | **Later** | Large files and poor colour, but some email tools need it. |
| Free text placement | **Skip** | It leads towards a design editor. Five good layouts are a strength. |
| Accounts, cloud sync, AI prompts | **Skip** | They break the promise that makes this product different. |
| More generators | **Later** | Raise the weak eight first. Then consider a woven or knit pattern and a Voronoi or cell texture. |

---

## 11. Improvement backlog

Ranked by value for effort. Risk is the chance of breaking something that works.

| Rank | Item | Impact | Effort | Risk |
|---|---|---|---|---|
| 1 | BUG-01 clickable gallery | Very high | S | Very low |
| 2 | BUG-05 export the visible frame | High | S | Low |
| 3 | BUG-11 and BUG-12 number fields and shortcuts | High | S | Low |
| 4 | BUG-07, BUG-08, BUG-24 honest, working links | High | S | Low |
| 5 | BUG-10 scroll to top on phones | High | S | Low |
| 6 | BUG-03 and BUG-04 pause, cancel, clean up | High | S | Low |
| 7 | BUG-06 real undo | Very high | M | Medium |
| 8 | BUG-09 automatic type colour | High | M | Medium, changes defaults |
| 9 | BUG-13, BUG-14, BUG-15 loop faults | High | S | Low, changes some saved links slightly |
| 10 | BUG-17, BUG-26, BUG-27, BUG-28 image handling | High | S | Low |
| 11 | BUG-18 and BUG-19 font reliability | Medium | S | Low |
| 12 | BUG-36 self-host Geist, render before fonts load | Medium | S | Low |
| 13 | BUG-16 moods keep your work | Medium | S | Low |
| 14 | BUG-21, BUG-22, BUG-23, BUG-38 accessibility | Medium | S | Low |
| 15 | Registry tests and CI | High | M | Very low |
| 16 | Faster 3D noise | Medium | S | Very low, output is identical |
| 17 | BUG-40 stop off-screen animation | Medium | S | Low |
| 18 | Reject blank and faint random results | High | M | Low |
| 19 | Pinned artwork on phones | High | M | Medium |
| 20 | BUG-02 streaming video encoder | High | L | Medium |
| 21 | BUG-32 fit text to the canvas | Medium | M | Medium |
| 22 | BUG-20 embedded serif and condensed | Medium | M | Low |
| 23 | Local library | High | M | Low |
| 24 | Contact sheet | High | M | Low |
| 25 | BUG-41 real detail at 4× | Medium | M | Medium |
| 26 | Workers for three heavy tools | Medium | L | Medium |

---

## 12. Implementation roadmap

Each phase should end with its tests passing.

### Phase 1. Critical bugs and reliability

BUG-01, 05, 06, 07, 08 (copy), 10, 11, 12, 13, 14, 15, 17, 18, 24, 26, 31. Add the test setup first, then fix each bug beside its test. Update vite.
**Done when** every gallery card opens, every edit can be undone, and all loops pass the seam test.

### Phase 2. Performance and export

BUG-03, 04, 19, 20, 25, 29, 36, 37, 40, 41, then BUG-02. Unroll the noise function. Render before fonts load.
**Done when** a 12 s loop adds less than 400 MB, no frames are missing, and no request leaves the site.

### Phase 3. UX and visual polish

BUG-09, 16, 21, 22, 23, 27, 28, 32, 38, 39, 43. Pinned mobile artwork, tool switcher in the header, active moods, visible locks, new panel order.
**Done when** axe reports nothing, and a phone user can see the artwork while moving any slider.

### Phase 4. Creative enhancements

Reject weak random results. Contrast-aware palettes. Neutral default copy. Moods for the 11 tools without them. Better 3:1 layouts. BUG-30, 33, 34, 35, 42, 44.
**Done when** blank and faint results are under 2 % for every tool.

### Phase 5. New features and long-term improvements

Local library, contact sheet, brand palettes, all-format export, seamless tiles, outlined text, workers for heavy tools.
**Done when** someone can start from their brand colours, compare 12 options, save three and export them in five formats, all on their own device.

---

## 13. Testing strategy

**Tools.** Vitest for logic and Playwright for the browser. Both are development-only. No screenshot service is needed.

**Main idea.** Loop over the `TOOLS` list. A new generator is then tested on the day it is added.

| Layer | What it checks |
|---|---|
| Unit | History reducer, link encode and decode with bad input, `sanitizeValues` with fractional and out-of-range numbers, randomize with locks |
| Every tool, in the browser | Renders at default, minimum and maximum. No `NaN` in SVG. Same state gives the same pixels. Two seeds differ, or the tool opts out |
| Every animated tool | The seam change is under 2 times the median frame change. Glitch Field is exempt |
| Every tool, 50 randomizations | Under 2 % blank or faint. Locked values hold |
| Journeys | Each card opens with a 90 ms press. Edit, undo, redo. Open a second link for the same tool. Upload, randomize, copy link. Phone arrival shows the artwork |
| Exports | PNG equals the paused preview. Copied and downloaded SVG are equal. Video frame count is complete. Filenames differ by format |
| Accessibility | axe on the gallery, three tabs and the open menu. Radio groups respond to arrows |
| Privacy | A full session makes no request to another origin |

**In CI, on each pull request.** Type check, unit tests, build, then the browser suite in Chromium. Run journeys in Firefox and WebKit too, because this audit could not. Add a budget of 150 KB gzip for the script.

**By hand before a release.** One export in Figma and one in Illustrator. One video on a real iPhone. One pass with VoiceOver.

---

### Evidence files

`audit-evidence/` holds nine compressed images: all defaults, a Randomize sample, the rings fault, paused preview against PNG, SVG font difference, the lost image, the phone scroll fault, type and stamp extremes, and the desktop interface.
