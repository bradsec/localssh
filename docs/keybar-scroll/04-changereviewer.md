# 04 changereviewer: pan lock while zoomed (commit 34e2133, pageScrollLock only)

## 1. Change and intent

Commit 34e2133 on claude/focused-cerf-1auc6y. Under review: frontend/src/pageScrollLock.ts (+14/-1) and frontend/src/pageScrollLock.test.ts (+47/-1). The docs in the commit are out of scope. The working-tree frontend/ matches 34e2133 (`git diff --quiet 34e2133 -- frontend` succeeded); the only uncommitted change is the orchestrator's docs/keybar-scroll/00-plan.md.

Change: the touchmove handler returns before cancelling when `visualViewport.scale > 1.01`, re-checked on every move, so the user can pan a zoomed page back to controls the zoom pushed off screen. At the page's own scale, drags are still refused, including while the keyboard is up (stated in the commit message and in 03).

## 2. Verdict

APPROVE WITH NITS. Confidence: HIGH for the logic and the tests, MED for iOS scale values at rest. The iOS part rests on WebKit source and was not seen on a device. No finding blocks the merge.

- Impact if wrong: medium. If iOS reported scale above 1.01 at the page's own zoom, the slide under the keyboard that the lock exists to stop would come back. It would be visible but would not lose data.
- Likelihood: low on iPhone (section 4, item 1).
- Protection: three unit tests. Two fail on the old code (observed). Neither Chromium e2e nor the unit tests can show iOS scale values.
- Recoverability: full. It is a one-line early return with no persisted state, so a revert restores the old behaviour.

## 3. Findings

R1 | LOW | frontend/src/viewportHeight.ts:67-80, app.css:249-254 (G1) | Now that pans are allowed while zoomed, the vertical part of a pan moves the visual viewport. `.app-shell--session` is `position: fixed` with `top: var(--app-viewport-offset)` and `height: var(--app-height)`, so it fills the visual viewport vertically at any scale. A vertical pan reveals nothing new. The shell follows offsetTop only through the visualViewport `scroll` event and a 100 ms timer, so a vertical drag can briefly slide the shell and then snap it back. Horizontal pans, which are what reach the clipped right side, are not coupled: offsetLeft is not tracked, and the shell is `left: 0; width: 100%` of the layout viewport. G1 is therefore cosmetic lag, not a broken recovery. SUSPECTED: Chromium cannot show it (03, P2). | Zoomed page, diagonal or vertical one-finger drag over the toolbar or key bar | None needed for this change. If lag is seen on a device, have F2 decide whether the shell follows offsetTop only while `data-keyboard` is set. | MED

R2 | LOW | frontend/src/pageScrollLock.ts:56 | While zoomed with the keyboard up, a drag over the toolbar or key bar is now let through and pans the visual viewport. This is the slide the lock was written to stop (file header, lines 3-8). It is limited to the zoomed state, where the pan is the point of the change, and the offsetTop pinning (R1) pulls the shell back after the pan. This is an accepted trade-off, not a defect. | Zoomed and keyboard open, vertical drag outside the terminal | Accept. Mention it in the device check. | MED

R3 | LOW | frontend/src/pageScrollLock.test.ts:99-105 | No test pins the 1.01 tolerance. A scale of 1.005 (inside the tolerance) is not exercised, so changing `>` 1.01 to `> 1` would pass all tests. | A WebKit that reports a scale fractionally off 1 at rest | Add a case with `zoomTo(1.005)` that expects `defaultPrevented` true. | HIGH

R4 | LOW | frontend/src/pageScrollLock.test.ts:80-92 | `zoomTo(undefined)` in afterEach leaves an own `visualViewport` property whose value is undefined on `window`, instead of removing it. jsdom has no visualViewport by default (`new JSDOM('').window.visualViewport` is undefined), and vitest isolates each file, so nothing observable changes today. | A later test in the same file that checks `"visualViewport" in window` | Use `delete (window as any).visualViewport` in afterEach. | HIGH

R5 | LOW, pre-existing, SUSPECTED | frontend/src/viewportHeight.ts:81 | Under zoom, `visualViewport.height` shrinks (layout height / scale). If iOS reports `window.innerHeight` as the layout height, any scale above about 1.17 on an 844px portrait page makes `innerHeight - vv.height > 120`, and `data-keyboard="open"` is set with no keyboard. The only effect is a bottom-padding change on the key bar (app.css:3129-3136). This change makes the zoomed state easier to sit in, but it did not add the bug. | Pinch-zoom above about 1.17 with no keyboard | Gate the keyboard check on `vv.scale <= ZOOMED_SCALE`, or compare against `vv.height * vv.scale`. | LOW

No HIGH or CRITICAL findings.

## 4. Focus questions

1. Does iOS report scale > 1.01 at the page's own zoom? Not on iPhone for this page, as far as the source shows (MED).
   - WebKit computes `scale = page->pageScaleFactor() / page->chrome().client().baseViewportLayoutSizeScaleFactor()` (Source/WebCore/page/VisualViewport.cpp, WebKit main, fetched 2026-12-17). The base factor is divided out so that automatic view-scale adjustment reports 1 at the default scale (WebKit bug 275260, June 2024).
   - Page zoom and text zoom (Safari aA) go into `pageZoomFactor`, which WebKit uses to divide width, height and offsets. It is not part of `scale`. The spec draws the same line: page zoom changes the initial viewport, while the scale factor "acts like a magnifying glass" (CSSOM View, section 2.2, drafts.csswg.org/cssom-view, fetched 2026-12-17).
   - The page declares `width=device-width, initial-scale=1` (frontend/index.html:5), so pageScaleFactor is 1 at rest. The on-screen keyboard resizes the visual viewport but does not change pageScaleFactor.
   - Dynamic Type and other text-size accessibility settings do not touch the page scale unless the page uses `-apple-system-*` fonts.
   - Shrink-to-fit on an overflowing page gives scale below 1, so the lock stays active.
   - Remaining risk: WebKit builds older than the bug 275260 fix, on devices that use automatic view-scale adjustment (iPad, Stage Manager). There the reported scale could differ from 1 at rest; the direction depends on the adjustment. SUSPECTED, LOW. The iPhone is unaffected by that path.
   - The spec getter returns 0 for a document that is not fully active and 1 with no output device, so the lock stays on in both cases.
2. Is there a bad interaction from skipping the cancel per touchmove, partway through a gesture? None found.
   - With one finger, the scale cannot change mid-gesture. The only way the check flips during a sequence is a pinch (two touches, already passed through at line 51) followed by lifting one finger. That is the case the per-move check is meant for, and the test at pageScrollLock.test.ts:113-121 covers it.
   - When a move is let through, WebKit starts a native pan, and later moves arrive non-cancelable and hit line 52's early return. So the lock never fights a pan that is already running.
   - If a pinch-out brings the scale back to at most 1.01 with a finger still down, later moves are refused again. That ends the pan at the page's own scale, which is the intended state.
   - The cost per move is one property read, placed before the `getComputedStyle` walk, so it adds nothing measurable.
   - Terminal drags are unaffected because `.terminal-host { touch-action: none }` (03, G2) means the browser never pans there, whatever the handler does.
3. G1 (viewportHeight offsetTop coupling): see R1. The coupling affects only the vertical direction and is at worst a lag. The horizontal recovery path the user needs is not coupled to viewportHeight.

## 5. Callers and sibling paths checked

- `lockPageScroll` has one caller: App.tsx:444-448. It runs only while a tab is active, so the connect form is never locked.
- `trackViewportHeight` (App.tsx:434-440) and the CSS that reads its properties: app.css:249-254 (`.app-shell--session`), 389, 1232 and 3129-3136.
- No other touchmove `preventDefault` acts on the page. Terminal.tsx gestures call preventDefault on pointer events inside `.terminal-host`, which is `touch-action: none`.
- `ZOOMED_SCALE` is exported but used only in pageScrollLock.ts. viewportHeight.ts (R5) could reuse it.

## 6. Check results

Environment: Node 24.22.3 (Node 26 not installed). Unit tests ran with a temporary vitest config without `--no-webstorage`. E2E ran with a temporary Playwright config that only sets `executablePath: /opt/pw-browsers/chromium`. Both were deleted from frontend/ afterwards.

- New tests against the old pageScrollLock.ts (scratch copy of 34e2133 with 0b6955d's pageScrollLock.ts):
  ```
  × lets a drag pan the zoomed page to controls off screen
  × follows the scale as it changes during the gesture
  AssertionError: expected true to be false // Object.is equality
  Tests  2 failed | 9 passed (11)
  ```
- Unit suite on the working tree: `Test Files  39 passed (39)` / `Tests  556 passed (556)`.
- Full e2e: `Running 109 tests using 2 workers` / `109 passed (1.9m)`. Chromium cannot exercise the zoomed branch (03, P2), so this shows only that nothing regressed.
- `npx oxlint`: exit 0. `npm run format:check`: "All matched files use the correct format."
- Processes: the e2e run orphaned one relay (pid 4170), which I killed. No relay or sshd from my runs remains. The scratch copy was deleted. `git status --short` shows only ` M docs/keybar-scroll/00-plan.md` (not mine).

## 7. Not reviewed or not verified

- The docs in 34e2133 (out of scope).
- The behaviour on a real iPhone: scale at rest with the keyboard up, the pan after a zoom, and the lag in R1. Device check: open the keyboard at normal zoom and drag the toolbar; it should not slide. Pinch in on the toolbar and drag the key bar left; it should pan to the hidden keys. Then drag vertically while zoomed and watch for the shell jumping.
- How iOS reports `window.innerHeight` under pinch zoom (R5).
- Builds of iOS older than the WebKit bug 275260 fix.

Sources (accessed 2026-12-17):
- WebKit main, Source/WebCore/page/VisualViewport.cpp: https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/page/VisualViewport.cpp
- WebKit bug 275260, "visualViewport.scale should be 1 at default scale when using automatic view scale adjustment": https://bugs.webkit.org/show_bug.cgi?id=275260 (seen through search results; the bug page itself was not opened)
- CSSOM View (Editor's Draft), sections 2.2 and VisualViewport `scale`: https://drafts.csswg.org/cssom-view/

Route: R3 and R4 go to the change author or debugengineer, as optional changes. R1 and R5 go to the F2 follow-up (codereviewengineer).

Unverified: iOS device behaviour for every point above; R1 and R5 (SUSPECTED); the scale at rest on pre-fix iPad WebKit; Node 26 runs.
