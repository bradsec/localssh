# 03 debugengineer: let one-finger pans through on a zoomed page (F1)

Environment: Node 24 (Node 26 is not installed) with a scratch vitest config that drops `--no-webstorage`. A scratch Playwright config points at `/opt/pw-browsers/chromium`. Both scratch configs and both probe specs are deleted. Relay ports 8811-8818 were used, and each relay was killed after its run. Git is left to the orchestrator. `docs/keybar-scroll/00-plan.md` (MM) is the orchestrator's file and was not touched.

## 1. Symptom and minimal reproduction

Symptom: when the page is zoomed (visualViewport.scale > 1), `lockPageScroll` still cancels one-finger drags that no element scrolls. That leaves no way to pan to controls the zoom pushed off screen. Round 1 removed the known cause of the zoom, but a pinch on the toolbar or any future focus zoom still traps the user.

Reproduction (unit, jsdom): set `window.visualViewport = { scale: 16/14 }`, attach the lock, and dispatch a cancelable one-finger touchmove over a non-scrolling element.
`npx vitest run src/pageScrollLock.test.ts` on the code before the fix:
```
× lets a drag pan the zoomed page to controls off screen
× follows the scale as it changes during the gesture
FAIL  src/pageScrollLock.test.ts > lockPageScroll > while the page is zoomed > lets a drag pan the zoomed page to controls off screen
AssertionError: expected true to be false // Object.is equality
FAIL  src/pageScrollLock.test.ts > lockPageScroll > while the page is zoomed > follows the scale as it changes during the gesture
AssertionError: expected true to be false // Object.is equality
Tests  2 failed | 9 passed (11)
```
`defaultPrevented` was true: the lock refused the pan.

## 2. Hypotheses

ID | hypothesis | evidence for | evidence against | result
---|---|---|---|---
P1 | The lock does not consider zoom: it cancels every unconsumed one-finger touchmove whatever the visual viewport scale | pageScrollLock.ts (before): only the touch count, cancelable, and scrollableAncestor are checked | none | CONFIRMED by the unit repro
P2 | A Chromium e2e can show the bug (CDP `Emulation.setPageScaleFactor` plus `Input.dispatchTouchEvent`) | Chromium supports page scale | the probe showed that, while zoomed, Chromium delivers touchmove as `cancelable: false` with no element target, so the page panned (offsetLeft 0 to 48) with the old code and with the new code alike | RULED OUT as a regression test; the e2e is not useful here

## 3. Root cause chain

1. Trigger: the page is zoomed in (a pinch, or a focus zoom by Safari).
2. Fault: `onTouchMove` (pageScrollLock.ts) cancels any cancelable one-finger move whose target has no scrollable ancestor, and it never checks the visual viewport scale.
3. Propagation: on a zoomed page the visual viewport is smaller than the layout viewport, so panning is the only way to reach the rest of the layout, and that pan is exactly the move being cancelled.
4. Observed failure: controls off screen (the right of the toolbar and key bar) cannot be reached by dragging.
The lock exists to stop the page sliding under the keyboard at scale 1. A zoomed page is a legitimate state the lock never accounted for, so the lock is the root cause.

## 4. Fix applied (files only; git owned by orchestrator)

`frontend/src/pageScrollLock.ts`:
```diff
+export const ZOOMED_SCALE = 1.01;
 ...
     if (event.touches.length > 1) return;
     if (!event.cancelable) return;
+    // A zoomed page is wider and taller than the screen, so a drag is the only
+    // way back to the controls the zoom pushed out of view. Read on every move:
+    // the finger left down after a pinch pans at the scale the pinch reached.
+    if ((target.defaultView?.visualViewport?.scale ?? 1) > ZOOMED_SCALE) return;
     if (scrollableAncestor(event.target as Element | null, root)) return;
```
The header comment and JSDoc now also mention zoomed drags.

Per touchmove, not at touchstart: a pinch-in that ends with one finger still down continues as a one-finger pan. The touchstart of that gesture happened at scale 1, so a check made once at touchstart would keep blocking the pan the user is making on the zoomed page. Reading `visualViewport.scale` is a property read, with no layout, and it runs before the existing `scrollableAncestor` walk, so the per-move cost does not go up. The 1.01 tolerance keeps a scale reported as a fraction off 1 from counting as zoomed.

Unchanged: the touch count check (pinches go to the browser), the cancelable check, and the block at scale 1, including while the keyboard is up. Pinch handling is unchanged.

Regression tests, `frontend/src/pageScrollLock.test.ts`, describe "while the page is zoomed":
- "lets a drag pan the zoomed page to controls off screen" (scale 16/14): failed before the fix, passes after.
- "still refuses the drag at the page's own scale" (scale 1): passes before and after, and guards the keyboard case.
- "follows the scale as it changes during the gesture" (1 then 1.5 within one listener lifetime): failed before, passes after. It guards the per-touchmove choice.

The listeners are released in `afterEach`. On the first run they were released inline, so a failing expectation leaked a listener and made the next test, "stops refusing drags once released", fail spuriously.

## 5. Verification

- Unit repro: before the fix, 2 failed / 9 passed (verbatim above). After: all 11 pass.
- Unit suite: round-1 baseline `Test Files 39 passed (39) / Tests 553 passed (553)`. After: `Test Files 39 passed (39) / Tests 556 passed (556)` (+3 new).
- E2E `key-bar.spec.ts touch-editing.spec.ts touch-selection.spec.ts iphone-polish.spec.ts`: baseline with HEAD's pageScrollLock.ts swapped in `75 passed (1.2m)`. After the fix: `75 passed (1.1m)`.
- Full e2e after the fix: `109 passed (1.9m)`. Round 1's 113 included the 4 orchestrator probe tests, since deleted.
- `npm run lint`: no findings. `npm run format:check`: "All matched files use the correct format."
- The diff contains only pageScrollLock.ts and pageScrollLock.test.ts. Probes are removed and no relay or sshd from my runs is left running.

## 6. Sibling risks and related findings (reported, not fixed)

ID | SEVERITY | file:line | problem | proposed fix
---|---|---|---|---
G1 | MED (SUSPECTED) | frontend/src/viewportHeight.ts:65-73 (F2) | with pans now allowed while zoomed, a vertical pan changes visualViewport.offsetTop, and the shell follows it through `--app-viewport-offset`. The shell may therefore track the pan vertically instead of revealing more layout; horizontal pans are unaffected. Not observable in Chromium (see P2). | decide in F2 whether the shell follows offsetTop only when the keyboard is open
G2 | LOW | frontend/src/app.css `.terminal-host { touch-action: none }` (F3) | a one-finger drag that starts over the terminal still cannot pan a zoomed page, because touch-action none stops the browser from panning whatever the lock decides. The pan works from the toolbar and key bar, which is where the clipped controls are. | leave unless F3 is reopened
G3 | LOW | e2e coverage | Chromium emulation cannot exercise this lock while zoomed (CDP touches arrive non-cancelable with no target), so only the unit test guards it | device check below

## 7. Not verified

Unverified:
- iOS Safari behaviour (SUSPECTED, HIGH): that `visualViewport.scale` stays 1 while the keyboard is up and rises above 1 under pinch or focus zoom. This is the Visual Viewport spec model (scale is the pinch-zoom factor), recalled and not re-fetched this round. If iOS reported scale > 1.01 at rest with the keyboard up, the old page slide under the keyboard would come back. Device check: pinch in on the toolbar, then drag the key bar left; separately, open the keyboard at normal zoom and drag the terminal, which should not slide.
- G1: the vertical interaction with viewportHeight's offset tracking under zoom was not observed.
- Node 26 not available; ran on Node 24.

## 8. Docs and changelog

None. USER-GUIDE does not describe panning, and the repo has no CHANGELOG. Suggested release-notes line: "On a zoomed-in page on iPhone, dragging now pans to the controls the zoom pushed off screen."
