# 02 changereviewer: editing-host font floor (uncommitted diff on 0b6955d)

## 1. Change and intent

Diff (working tree against HEAD 0b6955d): frontend/src/terminalTouch.ts (+8/-5), frontend/src/app.css (+3), frontend/e2e/touch-selection.spec.ts (+31). 42 lines added, 5 removed.

Change: `applyFont` now sets the terminal font family, size, weight, letter spacing and line height on the row copy (`.terminal-touch-rows`) instead of on the contenteditable host. The stylesheet sets the host to 16px. This keeps iOS Safari from zooming to 16/font-size when the host takes focus, so the toolbar, key bar and terminal are no longer cut off on the right with no way back (stated intent, 01-debugengineer.md section 3).

## 2. Verdict

APPROVE WITH NITS. Confidence HIGH for the code change in Chromium emulation. The iOS outcome stays SUSPECTED and relies on the WebKit source cited in 01. No finding blocks the merge. N1 to N3 are LOW.
- Impact if wrong: medium. Touch selection would draw out of line with the live rows, or the zoom would come back. Both are visible right away and do not corrupt data.
- Likelihood: low. Alignment was measured at 10, 14, 24 and 32px with zero mismatches (section 5).
- Protection: good for the trigger. The new test fails on HEAD, and it also fails when the TS half is kept without the CSS half. The existing "mirrors live rows" test guards row tops and font.
- Recoverability: full. Two style properties move and nothing is persisted. A plain revert works.

## 3. Findings

N1 | LOW | frontend/e2e/touch-selection.spec.ts:83-107 | The test checks the WebKit trigger condition (the focused host's computed font-size), not the zoom itself. Chromium never zooms on focus, so the original user symptom has no automated guard. | A future change that zooms the page some other way (another editable under 16px, a viewport meta change) | Accept as the limit of emulation. Optionally add a sibling assertion that every visible focusable `input, textarea, select, [contenteditable]` in a touch session computes to at least 16px, so new editables are covered too. | HIGH

N2 | LOW | frontend/src/app.css:586-593 and frontend/src/terminalTouch.ts:239-246 | The host now inherits the UI font (measured: `"IBM Plex Sans" ... | 16px | 20px` line height) instead of monospace. Anything the browser inserts into the host outside `.terminal-touch-rows` renders in that font, and `restoreMirror` (Terminal.tsx:333-338) only resyncs the rows' children, so such a node would stay. Before the change the same stray node also stayed, just in a monospace 14px font. This is pre-existing and SUSPECTED: I could not produce a caret outside the rows, because `beforeinput` is cancelled (Terminal.tsx:288) and `placeCaretAtCursor` puts the caret inside a row. | An uncancellable input (IME or dictation) while the caret sits at host level, after the last row | No action for this change. If it is ever seen, make `restoreMirror` also remove host children other than `rows`. | LOW

N3 | LOW | user request vs diff | The user asked to "slide or scroll" the top and bottom menus. The diff removes the zoom that hid them and does not make either bar scroll. 01 records this (H5, F5). A device that is already zoomed stays zoomed until a reload or a pinch-out over the toolbar, because pageScrollLock (F1) still cancels one-finger pans. | A user who updates without reloading, or who pinch-zooms for any reason | Tell the user to reload once after deploying. Track F1 and F2 from 01 separately. | MED

No HIGH or CRITICAL findings.

## 4. Callers and sibling paths checked

- Font and geometry readers. `applyFont` is the only writer of font metrics in terminalTouch.ts (lines 239-246), and `sync` calls it on every render and scroll. Nothing in terminalTouch.ts, terminalSelection.ts or terminalGestures.ts reads the host's computed font, line height or rects. `bufferRange` / `frozenRange` (terminalTouch.ts ~150-156) compare text only. `placeCaretAtCursor` (terminalTouch.ts ~263-280) walks text nodes inside `rows.children[cursorY]`, so the caret takes the rows' font. Terminal.tsx gesture code (616, 659, 674) uses the `.terminal-host` element's rect and clientHeight divided by `term.rows`, which this diff does not touch. Other consumers of `textLayer.mirror` / `.rows` (Terminal.tsx:240, 248, 337, 607, 748) use containment, focus and children only.
- Measured alignment after the change (probe spec, run in a scratch copy of the working tree). For font sizes 10, 14, 24 and 32: the computed family, size, line height, letter spacing and weight of `.terminal-touch-rows` equal those of `.xterm-rows`. Every non-empty row's text range rect (left, right, top, bottom) in the copy equals the live row's. Copy height equals host height. The caret height follows the row font (11, 16, 28 and 38px). The 24 and 32px cases matter because the host (16px) is then smaller than the rows; alignment still holds.
- The CSS rules on the subtree (`.terminal-touch-text span { height: 100% }`, `.xterm-bold`, `> div { width: fit-content }`) carry no font size, so they behave as before.
- Other editables in touch sessions. The xterm helper textarea is 16px through app.css:648-650. xterm sets no inline font-size on it (checked in node_modules/@xterm/xterm/lib/xterm.mjs: only left, top, width, height and lineHeight are set inline). It also has tabIndex -1 and pointer-events none in touch mode, and `term.focus()` runs only when there is no touch layer (Terminal.tsx:177-179, 748-749). xterm's composition view gets the terminal font size inline, but it is not focusable. Every `<input>`, `<textarea>` and `<select>` in components/*.tsx sits under `.field` (app.css:1519-1521), `.file-panel__filter` / `.file-panel__path` (818, 1082), `.clipboard-menu__field textarea` (2314) or `.settings-dialog__body select` (2401). All of these use `--text-input: max(16px, 1rem)` or 16px. The exceptions are radio and file inputs, which do not trigger focus zoom, and the `hidden` VaultUsernameField (SavedHosts.tsx:495-505). This agrees with the scan in 01.
- Would the new test fail on the old code? Yes, observed (section 5). Inline `mirror.style.fontSize` beat the stylesheet, so the host computed to 14 and 10. Partial fix: with only the TS change and no CSS line, the host inherits 14px from its ancestors and the test still fails, so the test also protects the CSS half.

## 5. Check results

Checked-out state: working tree with the three modified files above, base 0b6955d (`git status --short`). Environment: Node 24.22.3 (Node 26 is not installed). Unit tests ran with a temporary vitest config that only drops `--no-webstorage`. E2E ran with a temporary Playwright config that only adds `launchOptions.executablePath: /opt/pw-browsers/chromium`. Both temporary configs were deleted.

- Old code (`git archive HEAD` into the scratchpad plus the new spec), `-g "at least 16px"`:
  ```
  Expected: >= 16
  Received:    14
  Expected: >= 16
  Received:    10
  2 failed
  ```
- Old code plus only the new terminalTouch.ts (no CSS line), `-g "at least 16px|mirrors live rows"`:
  ```
  Expected: >= 16
  Received:    14   (both the 14px and the 10px case)
  2 failed
  ```
  ("mirrors live rows" passed.)
- Alignment probe on the working-tree copy (10/14/24/32px): `4 passed (11.0s)`, zero mismatches.
- Full e2e on the working tree: `Running 109 tests using 2 workers` / `109 passed (1.9m)`.
- Unit: `Test Files  39 passed (39)` / `Tests  553 passed (553)`.
- `npx oxlint`: no output, exit=0.
- `npm run format:check`: "All matched files use the correct format." (run after the temporary configs were removed).
- Processes: each run left one orphaned relay (tsx, PPID 1). I killed every one (pids 18509, 19076, 19656, 19982, 20949), and none remain. This matches F6 in 01.

## 6. Not reviewed or not verified

- The real iOS Safari behaviour. No device was available. The zoom rule comes from the WebKit source cited in 01, which I did not re-fetch this session. SUSPECTED, confidence HIGH.
- Whether iOS keeps a zoom it applied before this fix until reload (N3). Not testable here.
- Caret position compared with xterm's cursor cell. The probe did not find a `.xterm-cursor` element under the DOM renderer, so the caret x position was not compared with the cursor. Caret height and row text rects were compared.
- Node 26 and the `--no-webstorage` vitest flag were not exercised.
- The new test's stability: it ran 3 times in total (old code, partial fix, full suite) with consistent results, but no repeated-run stress test was done.

Unverified: iOS on-device result; WebKit source not re-fetched; caret-vs-cursor x position; N2 (SUSPECTED); Node 26 runs.

Route: N1 and N2 go to the change author or debugengineer if wanted. The F1, F2 and F5 follow-ups (pan lock under zoom, width pinning, scrolling key row) are outside this change and go to codereviewengineer and uiuxdesigner.
