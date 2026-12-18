# 01 debugengineer: toolbar and key bar cut off on iPhone

Environment notes: Node 26 is not installed here (only /opt/node22, /opt/node24). Unit tests ran on Node 24 with a scratch vitest config that drops `execArgv: ["--no-webstorage"]` (Node 24 rejects the flag). E2E ran through a scratch Playwright config that only adds `launchOptions.executablePath: /opt/pw-browsers/chromium`. Both scratch configs were deleted afterwards. A relay left on port 8787 (pid 4991, started 09:00, not mine) was not touched. My runs used ports 8797-8806, and I killed each relay they left behind. Global teardown does not stop the relay; see F6.

## 1. Symptom and minimal reproduction

Symptom (user screenshots, iPhone Safari): the whole UI is drawn larger and its right side is cut off. Top bar ends at "··· Act", the key bar ends at "M" of More, and terminal text and the tmux status line are clipped. There is no way to pan to the hidden part.

Measured scale from user-portrait.png (1170 device px = 390 CSS px at 3x) against probe-390x844.png:
- ctrl key: 48 CSS px in layout, 164/3 = 54.7 on device, ratio 1.14
- ctrl left edge: 56 in layout, 193/3 = 64.3 on device, ratio 1.15
- "More" left edge: 318 in layout, about 1092/3 = 364 on device, ratio 1.14
- terminal glyph advance is about 9.4 CSS px on device, which is a 16px monospace font

The landscape screenshot gives ratios of 1.12 to 1.13 from key widths. Each value matches 16/14 = 1.143, where 14px is the default terminal font size (`frontend/src/storage/settingsStore.ts:26`).

Minimal reproduction (automated). On a touch session, focus the terminal editing host and read the computed font-size of the focused element. That value is what WebKit uses to decide whether to zoom on focus.
`E2E_RELAY_PORT=<free> npx playwright test touch-selection.spec.ts -g "at least 16px" --trace off --reporter=line`
Before the fix:
```
1) e2e/touch-selection.spec.ts:83:3 › the editing host is at least 16px with a 14px terminal font
   Error: expect(received).toBeGreaterThanOrEqual(expected)
   Expected: >= 16
   Received:    14
2) e2e/touch-selection.spec.ts:83:3 › the editing host is at least 16px with a 10px terminal font
   Expected: >= 16
   Received:    10
2 failed
```
Chromium does not zoom on focus, so emulation cannot show the visible clipping. The test checks the trigger condition from the WebKit source cited below, not the zoom itself.

## 2. Hypotheses

ID | hypothesis | evidence for | evidence against | result
---|---|---|---|---
H1 | Safari zooms in when the terminal editing host (contenteditable, added in d97c496) takes focus, because the host's own font-size is 14px | WebKit scales to `16 / nodeFontSize` on focus; nodeFontSize is the focused element's used font size; the host copied the terminal's 14px; measured scale is 1.14 in both orientations | none found | CONFIRMED (trigger proven in code and test; on-device result SUSPECTED, HIGH)
H2 | The user pinched to zoom in | possible on any page | the scale matches 16/14 in both screenshots, which a random pinch would not do twice | LOW, not excluded
H3 | The layout viewport is wider than the screen | none | the probe shows scrollWidth == innerWidth at all four sizes; the device shows the same layout scaled up, not a wider layout | RULED OUT
H4 | Safari's per-site page zoom (aA menu) | makes things bigger | page zoom changes the layout width, so the key bar would drop keys into More and xterm would refit; clipped tmux and terminal columns show the layout was not refit | RULED OUT
H5 | The user wants the key row itself to scroll sideways | the words "slide or scroll" | every clipped control fits once the zoom is gone; the scroll request follows from being cut off | LOW; scrolling key row is a design question (see F5)
H6 | pageScrollLock blocks the pan back | it cancels one-finger touchmove when nothing scrolls (pageScrollLock.ts:47-50) | it does not cause the zoom | CONTRIBUTING, reported as F1

WebKit source checked (main branch, fetched 2026-12-17, raw.githubusercontent.com/WebKit/WebKit/main):
- `Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm` `_zoomToFocusRect`: `const double webViewStandardFontSize = 16; scale = clampTo<double>(webViewStandardFontSize / fontSize, minimumScale, maximumScale);`. It skips the zoom only when `abs(scale/currentScale - 1) < 0.1`. 16/14 = 1.143 clears that threshold.
- `Source/WebKit/UIProcess/ios/WKContentViewInteraction.mm` `_zoomToRevealFocusedElement` passes `fontSize:_focusedElementInformation.nodeFontSize` and runs `if (!requiresKeyboard || revealFocusedElementDeferralReasons.isEmpty())`. So it also applies with `inputmode="none"` and no keyboard.
- `Source/WebKit/WebProcess/WebPage/ios/WebPageIOS.mm`: `information.nodeFontSize = renderer->style().fontDescription().usedSize()` of the focused element itself.
Scope: WebKit trunk. I did not confirm the shipping iOS release from release notes. This code path has existed for many years.

## 3. Root cause chain

1. Trigger: on a touch session, the user taps the terminal or the keyboard key, and `.terminal-touch-text` (contenteditable, terminalTouch.ts:216) takes focus.
2. Fault: `applyFont` copied the terminal font size onto the host itself (`mirror.style.fontSize = live.fontSize`, previously terminalTouch.ts:239). The host's own font size was 14px by default, below the 16px that WebKit treats as legible.
3. Propagation: Safari zooms the page to 16/14 = 1.143 and keeps that zoom after the tap. `viewportHeight.ts` pins the shell to `visualViewport.height`/`offsetTop` but not to its width or offsetLeft. The shell therefore still fits top to bottom while its right ~13% is outside the visual viewport.
4. Observed failure: the toolbar, key bar, terminal, and tmux line are cut off on the right. One-finger pans are cancelled by pageScrollLock (F1), and `.terminal-host { touch-action: none }` blocks pinch-out over most of the screen (F3), so the user cannot reach the clipped controls.
Is the broken state legitimate? A 14px terminal font is legitimate. An editable host whose own font is under 16px is not, and the project already treats 16px as a hard floor for input text (app.css:45-47, 643-646). So the root cause is the host's font size, not the pan lock.

## 4. Fix applied (git owned by orchestrator; files only)

- `frontend/src/terminalTouch.ts`: `applyFont` now puts the terminal font family, size, weight, letter spacing, and line height on the row copy (`rows`) instead of on the editing host.
- `frontend/src/app.css` (`.terminal-host--touch .terminal-touch-text`): `font-size: 16px`. The host has no inline content of its own, so its font size does not affect layout. The rows keep the terminal's size and still line up cell for cell.
```diff
-    mirror.style.fontSize = live.fontSize;
+    rows.style.fontSize = live.fontSize;
 (same for fontFamily, fontWeight, letterSpacing, lineHeight)
+  font-size: 16px;
```
Regression test: `frontend/e2e/touch-selection.spec.ts`, "the editing host is at least 16px with a {14,10}px terminal font". It asserts that the focused host is at least 16px, that the row copy matches `.xterm-rows`, and that the live font equals the configured size. The existing test "the editable layer mirrors live rows" still checks that the font matches and that row tops align.

## 5. Verification

- Repro after the fix: `-g "at least 16px"` is included in the run below and passes.
- Relevant specs, baseline vs after (`touch-selection.spec.ts touch-editing.spec.ts key-bar.spec.ts`): before `69 passed (1.0m)`, after `71 passed (1.0m)` (69 plus 2 new).
- Full e2e after the fix: `113 passed (2.2m)`. This included the orchestrator's 4-test probe, since deleted. The full suite was not run before the fix.
- Unit (vitest, Node 24 scratch config): baseline `Test Files 39 passed (39) / Tests 553 passed (553)`, after: identical.
- `npm run lint`: clean. `npm run format:check`: "All matched files use the correct format." `frontend/e2e/zz-probe.spec.ts` was deleted: it was an untracked probe and it failed format:check.
- Sibling scan (scratch probe, 390x844 touch, since deleted): every text-entry editable reachable on the connect screen, in a session, and in the Actions panel is 16px after the fix. The only 14px elements are the auth-method radios, which do not trigger a focus zoom, and a `username` text input inside a `[hidden]` container.

## 6. Sibling risks and related findings (not fixed)

ID | SEVERITY | file:line | problem | proposed fix
---|---|---|---|---
F1 | MED | frontend/src/pageScrollLock.ts:47-50 | cancels every one-finger pan that no element consumes, including when the page is zoomed (visualViewport.scale > 1). After any zoom (a pinch on the toolbar, or a future editable under 16px) the user cannot pan to off-screen controls. | skip preventDefault when `visualViewport.scale > 1.01`
F2 | MED | frontend/src/viewportHeight.ts:65-73 | pins height and offsetTop to the visual viewport but ignores width, offsetLeft, and scale, so under zoom the shell fits vertically and clips horizontally (the "only the right side is cut" look) | decide whether the shell should follow the visual viewport width, or not follow its height under user zoom
F3 | LOW | frontend/src/app.css:568-573 (`.terminal-host { touch-action: none }`) | blocks pinch-out over the terminal, which is most of the screen, so a zoomed page is hard to recover | accept as designed, or let F1 handle recovery
F4 | LOW | toolbar identity (probe-844x390.png, user-landscape.png) | landscape shows a gap inside the address, "tester@127.      0.0.1:35599", in Chromium too, so it is not zoom-related | separate layout bug for the identity text wrapping
F5 | LOW | frontend/src/components/KeyBar.tsx | the user asked to "slide or scroll" the key row. It is deliberately non-scrolling with overflow sent to More. A scrolling strip is a design decision. | refer to uiuxdesigner if wanted after this fix
F6 | LOW | frontend/playwright/global-setup.ts | the local relay outlives the Playwright run (orphaned with PPID 1), so the next run fails with EADDRINUSE on 8787 | stop the relay in global teardown

## 7. Not verified

Unverified:
- The real iPhone result (SUSPECTED, confidence HIGH). The zoom trigger comes from WebKit source and the 1.14 scale measured in the user's screenshots. No iPhone was available.
- iOS may keep a zoom applied before the fix until the page is reloaded or pinched out over the toolbar. The user should reload once after deploying.
- If the clipping persists after the fix and a reload, the next step is a device probe that shows visualViewport.scale, innerWidth, document.activeElement, and its computed font-size on screen. I did not build one because the evidence pointed to a single cause.
- Android Chrome does not zoom on focus by font size, so it is unaffected either way. Not tested on a device.
- Node 26 was not available; tests ran on Node 24.
- The full e2e baseline before the fix was not run; only the three relevant specs were.

## 8. Docs and changelog

None touched. docs/USER-GUIDE.md does not describe this behaviour. The repo has no CHANGELOG at the root. A release-notes line, if the orchestrator keeps one: "On iPhone, tapping the terminal no longer zooms the page and cuts off the toolbar and key bar."
