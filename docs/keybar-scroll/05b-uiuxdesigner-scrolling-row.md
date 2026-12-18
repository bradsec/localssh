# 05b uiuxdesigner: sliding key row with four side-by-side arrows

Supersedes `05-uiuxdesigner-arrow-pad.md`. The user rejected the 2x2 pad: "The arrows should be side by side not like that and the web should be able to be slide left or right on iPhone". Everything specific to the pad is dropped: no `arrows` id, no 48px keys, no 2x2 panel block, no `keyBarVersion` marker.

Designing: the touch-session key bar (portrait bottom row and the keys inside the short-landscape combined toolbar) for a self-hoster driving shells and coding-agent TUIs from an iPhone, doing ctrl/esc/tab/enter and cursor movement the system keyboard lacks, vibe calm and precise, on responsive web (iPhone Safari, portrait 320 to 440 CSS px, landscape 844 to 932), design system `DESIGN.md` (locked; edits proposed in section 8, not applied).

Mode: targeted refinement, Operate surface. The user has overruled DESIGN.md's "fit-to-width key bar, no horizontal scroll, overflow in a More keys panel" rule; this spec replaces that rule and nothing else. No new tokens.

Evidence read (in addition to the 05 list): `frontend/src/pageScrollLock.ts` at 34e2133 (drags pass when `scrollableAncestor` finds an element with `overflow-x: auto|scroll` and `scrollWidth > clientWidth`, and on any zoomed page), the `.help__topics` phone rule in `frontend/src/app.css` 2893-2913 (`overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent)`), `docs/keybar-scroll/01-debugengineer.md` (H5: the cut-off was Safari's focus zoom, fixed in d0c48a3; the scrolling row is the separate design request).

Measurements: static Chromium harness with the real `app.css` plus the proposed CSS (`/tmp/claude-0/s/279593587754/scratchpad/pad/harness2.html`, `/tmp/claude-0/s/279593587754/scratchpad/pad/scroll.css`, `/tmp/claude-0/s/279593587754/scratchpad/pad/measure3.mjs`). Landscape safe-area insets simulated at 47px and 59px. Mockups (real lucide `Keyboard` icon, light and dark, 390 at rest and slid 150px, 844 landscape): `/tmp/claude-0/s/279593587754/scratchpad/pad/montage2.png`; single frames `/tmp/claude-0/s/279593587754/scratchpad/pad/s2-<width>-<inset>-<start|mid>-<dark|light>.png`.

Dials: VARIANCE 1 (existing control row), DENSITY 8 (a key strip), MOTION 2 (native momentum scrolling only; no added animation).

Inventory, idea: N/A (refinement).

## 1. Decisions

Format: ID | decision | rationale | CONFIDENCE (evidence)

S-01 | Default order: ctrl, esc, tab, enter, ↑, ↓, ←, →, bksp, shift-tab, alt, ^C, ^D, ^Z, home, end, |, /, ~, -, A-, A+. | ↑ and ↓ keep positions 5 and 6, where Up is today (both screenshots) and where history recall lives; ← → follow as a pair, so the four arrows are one contiguous run. At 390 the run starts fully visible at rest and → needs a 64px slide. The ← ↑ ↓ → order would push ↓ under the fade at 390 and hide part of the most-used pair. | MED (positional continuity and use frequency are judgement; the alternative is OI-2).

S-02 | The four arrows are ordinary keys: 44 by 44, side by side, existing ids `up`, `down`, `left`, `right`, existing names "Up arrow", "Down arrow", "Left arrow", "Right arrow", 16px glyph faces. | The user's direction; meets DESIGN.md's 44px rule and Apple HIG. | HIGH.

S-03 | Remove More keys and its panel. The row holds every key in the user's order and slides. | Once the row slides, every key can be reached by sliding, so the panel would be a second way to reach the same keys. Removing the 64px More button and its 4px gap gives the row 68px, about 1.4 keys: at 390 the row shows ctrl to ↓ at rest instead of ctrl to ↑. Lost: the four-row grid that showed every key at once with the keyboard down (OI-1). | MED (trade-off judgement).

S-04 | Fixed and sliding parts. Portrait: `[Keyboard, fixed] [sliding row]`. Landscape combined toolbar: `[target 35%, fixed] [Keyboard, fixed] [sliding row] [Actions, fixed]`. Only `.key-bar__keys` scrolls. | Keyboard must stay one tap away (it raises and dismisses the keyboard). Actions and the target are not keys. | HIGH.

S-05 | Row keys have a fixed width: `flex: none; width: 44px` (the `flex: 1 1 44px; max-width: 64px` growth goes away). Bar padding stays 6px and keys stay 44px tall, so the bar is 57px tall in portrait and the toolbar 57px in landscape, both unchanged (measured). | Growth only existed to fill the dead slot before More. A scrolling row has no dead slot, and fixed widths make positions predictable while sliding. | HIGH.

S-06 | Off-screen affordance: the `.help__topics` edge fade on the row. A 40px right fade (`#000 calc(100% - 40px)` to transparent) while more keys lie to the right, and a 24px left fade while the row is scrolled from the start. Both are driven by `data-more-after` / `data-more-before` attributes set on scroll (passive listener, at most once per animation frame) and on resize. With no overflow there is no mask. Fixed key widths mean a key is always partly visible under the right fade at rest (measured at every width, section 2). | Reuses the app's one existing horizontal-overflow cue. The partly visible key plus fade tells the user the row slides; the left fade appears only once it has moved. | MED (consistency HIGH; whether users find it untested).

S-07 | Scroll CSS on `.key-bar__keys`: `overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; scrollbar-width: none` (+ `::-webkit-scrollbar { display: none }`); `touch-action: pan-x pinch-zoom`; `scroll-padding-inline: 40px`; `padding: 5px; margin-block: -5px` so a 3px focus outline with 2px offset is not clipped by the scroll box (the bar's 6px block padding absorbs the negative margin; this also puts 9px between Keyboard and the first key, which keeps Keyboard visually apart as app.css already intends). No scroll snap. | `pan-x` hands horizontal drags to the row and stops vertical drags on it from moving the page; `pinch-zoom` keeps pinch-out available to undo a zoom (debugengineer F3). `contain` stops the end bounce from moving the page. No snap, because proximity snapping with 40px scroll padding left keys resting 40px in from the edge in the harness and fights a fling; free momentum matches `.help__topics`. | HIGH for overflow, overscroll and touch-action; LOW for "no snap" (OI-3).

S-08 | Drag versus tap, per key in the row (Keyboard and Actions are outside the row and unchanged):<br>1. pointerdown: keep `preventDefault()` (terminal keeps focus). Record pointer id, clientX/Y, the row's `scrollLeft`, and whether the row scrolled in the last 100ms (`caught`). Never call `setPointerCapture`.<br>2. pointercancel: forget the press. The browser sends this when it takes the touch for panning, so a drag that becomes a scroll sends nothing.<br>3. pointerup on the same pointer id: send the key only if all of these hold: it was not `caught`, it moved no more than 10 CSS px from the pointerdown point in either axis, and the row's `scrollLeft` is unchanged.<br>4. click with `detail === 0` (hardware Enter or Space) sends as today, with no guard.<br>5. The modifier keys (ctrl, alt) follow the same rule, so a drag that starts on ctrl does not arm it. | Rule 2 covers the normal pan. Rule 3 covers movement the browser does not turn into a pan: vertical, which `pan-x` refuses, and movement under its slop. The scrollLeft check is a backstop if a pan starts without a cancel. The `caught` rule stops the tap that halts a fling from sending a key; iOS uses that touch to stop the momentum. 10px is a common touch-slop convention, not a tested value. | HIGH for rules 1, 2 and 4 (Pointer Events behaviour, current code); MED for the 10px threshold; LOW/SUSPECTED for `caught` until checked on an iPhone (OI-4).

S-09 | pageScrollLock: no change needed. A touchmove over the row finds the row through `scrollableAncestor` (overflow-x auto, scrollWidth > clientWidth) and is let through. When the row has nothing to scroll (a short custom order on a wide screen), the drag is refused, which is correct because there is nothing to move. On a zoomed page every drag passes (34e2133). | Code read; the module's header comment already names "the key bar sliding sideways". | HIGH (code read); SUSPECTED on device.

S-10 | Scroll position: kept while the bar stays mounted (key presses, modifier changes, keyboard up or down in portrait). It starts at 0 on load. When the landscape combined row and the portrait bottom bar swap places (keyboard opening in short landscape), the bar remounts and starts at 0. Not persisted. | Users keep their place while working; a reset on a layout swap is acceptable and simple. | MED.

S-11 | Accessibility. The toolbar "Terminal keys" stays. Every key is a tab stop in DOM order, as today. A key that takes keyboard focus scrolls into view: the featurebuilder calls `scrollIntoView({ block: "nearest", inline: "nearest" })` in the key's focus handler, and `scroll-padding-inline: 40px` keeps it clear of the fades. Touch presses do not take focus (pointerdown `preventDefault`), so tapping a key never moves the row. The focus outline stays 3px with 2px offset (S-07 padding). Names unchanged. With More removed, `aria-expanded` and `aria-controls` go with it, and Escape no longer has a panel to close. | Keeps hardware-keyboard and switch users able to reach and see every key. | HIGH (behaviour); Safari's support for scroll-padding during focus scrolling is SUSPECTED, which is why the explicit `scrollIntoView` call is required.

S-12 | Capacity and the editor. KeyBar still measures the row and reports `onCapacityChange(n)`, where n = keys fully inside the row at rest = `floor((clientWidth - 10 + 4) / 48)` (10 is the row's inline padding). The editor keeps its divider at index n with new text: "Below this line: slide the key bar to reach them on this screen". The hint becomes: "The row shows keys in this order. Slide it sideways to reach the rest." KeyBar no longer slices keys and always renders all of them. | The divider still answers the useful question: which keys are visible without sliding. | MED (wording is draft for a writer).

S-13 | Saved orders: no migration for custom orders. The ids already exist and every key is now on the bar. One narrow migration: when `loadTerminalSettings` reads a `keyBarKeys` equal to the old `DEFAULT_KEY_ORDER` exactly, it uses the new default (keep the old list as `LEGACY_DEFAULT_KEY_ORDER_1` in `terminalKeys.ts`). Edge case: a user who rebuilds the exact old order by hand gets it replaced on next load; accepted as negligible. | `saveTerminalSettings` stores the whole settings object, so anyone who changed font, theme or size has the old default saved. Without this the requesting user, whose bar in both screenshots is the default, would still see ← → after ^C. | HIGH that it is needed (code read); MED on the no-marker choice.

S-14 | Disabled and disconnected: unchanged. A closed tab shows the recovery row in place of the bar. When `disabled` is set, the Keyboard toggle is hidden, the row still slides, and keys are `aria-disabled` and send nothing. | No new behaviour. | HIGH.

## 2. Row at rest, default order

Portrait row clientWidth = viewport - 64 (8px bar padding on each side, 44px Keyboard, 4px gap). "Clear" means the key is outside the fade.

| Viewport | Row width | Clear at rest | Under right fade (visible px) | Capacity n | Slide to show → fully |
|---|---|---|---|---|---|
| 320 portrait | 256 | ctrl esc tab enter | ↑ (44), ↓ (11) | 5 | about 170px |
| 375 portrait | 311 | ctrl esc tab enter ↑ | ↓ (44), ← (18) | 6 | about 115px |
| 390 portrait | 326 | ctrl esc tab enter ↑, ↓ (last 3px in fade) | ← (33) | 6 | about 100px |
| 430 portrait | 366 | ctrl esc tab enter ↑ ↓ | ← (44), → (25) | 7 | about 60px |
| 844x390 combined, 47px insets | 329 | ctrl esc tab enter ↑ ↓ (touches fade edge) | ← (36) | 6 | about 100px |
| 844x390 combined, 59px insets | 313 | ctrl esc tab enter ↑ | ↓ (44), ← (20) | 6 | about 115px |
| 932x430 combined, 59px insets | 371 | ctrl esc tab enter ↑ ↓ | ← (44), → (30) | 7 | about 60px |

The slide distances bring → clear of the 40px fade. Plainly: with 44px keys, all eight of ctrl, esc, tab, enter, ↑, ↓, ←, → can never be visible at once below about 454px of viewport (8 keys and 7 gaps is 380px, plus 10px of row padding and the 64px Keyboard and padding). At 390 they are all on the first bar and one short slide apart. Slid 150px at 390 (mockup), the row shows enter (partly, under the left fade), ↑ ↓ ← → bksp, and shift-tab under the right fade.

Wireframe, 390 portrait at rest (CSS px):

```
|8|[ KB 44 ]4|5[ctrl]4[esc]4[tab]4[ ⏎ ]4[ ↑ ]4[ ↓ ]4[ ← ... (fade 40) |8|
             '------------- .key-bar__keys, scrolls x -------------'
bar: 1 border + 6 + 44 + max(6, safe-area-bottom)   (unchanged)
```

Landscape combined: `[Connected / user@host 35%][KB][ ctrl esc tab ⏎ ↑ ↓ ←(fade) ][... Actions]`.

## 3. States

Per key (unchanged visuals): default `--surface-subtle` fill, `--border` edge; pressed `:active` `--border` fill; focus 3px `--focus` outline, 2px offset; modifiers `--once` / `--locked` as today; disabled `aria-disabled` with no extra visual (as today). Row states: at start (right fade only), middle (both fades), end (left fade only), no overflow (no mask). Keyboard up and down: no change to the row; the `:root[data-keyboard="open"]` bottom-padding rule keeps `.key-bar` and drops `.key-bar-panel`. Empty order: the row is empty and Keyboard remains. The old "No keys. Add keys in Settings, Key bar." text lived in the More panel. Show it as a muted line inside the row (OI-5). Reduced motion: N/A (no animation added; momentum scrolling belongs to the OS).

## 4. Acceptance scenarios

Use the unit row-width stub for counts and e2e (Chromium emulation, `hasTouch`) for scrolling. Chromium emulation does not reproduce iOS momentum or the gesture arbitration, so A-11 to A-15 and A-23 also need an iPhone check.

| ID | Viewport / state | Action | Expected |
|---|---|---|---|
| A-01 | 390x844, default order | Connect | Toolbar "Terminal keys" contains Show keyboard, then all 22 keys in S-01 order; no "More keys" button; `.key-bar__keys` scrollWidth > clientWidth; the page does not scroll sideways (`documentElement.scrollWidth <= innerWidth`); bar height 57. |
| A-02 | 320x700, 375x667, 390x844, 430x932 | Connect, read keys fully inside the row at scrollLeft 0 | Match the section 2 table (5, 6, 6, 7 including the fade-overlapped key); right fade attribute present; left absent. |
| A-03 | 844x390 and 932x430, keyboard open (combined toolbar) | Connect, focus terminal | Header 57px tall; order target, Show/Hide keyboard, row, Actions; row scrolls; Actions and Keyboard stay at the same x after the row is scrolled to its end. |
| A-04 | 390 | Scroll the row to the end | Left fade present, right fade absent; last key "Text larger" fully visible and tappable. |
| A-05 | 390, keyboard up, terminal focused | Tap ↑ then ⏎ | Bytes `\x1b[A\r`; terminal input still focused. |
| A-06 | 390 | Slide row ~100px, tap → | Byte `\x1b[C`; scrollLeft unchanged by the tap. |
| A-07 | 390, keyboard down | Tap ↓ | Byte `\x1b[B`; keyboard state the same as tapping ↓ today. |
| A-08 | 390, application cursor mode | Tap ← | `\x1bOD`. |
| A-09 | 390, ctrl armed once | Tap → | `\x1b[C`; ctrl returns to off. |
| A-10 | Custom order with alt in view, alt armed once | Tap ← | `\x1b\x1b[D`; alt off. Alt locked: stays locked. |
| A-11 | Drag versus tap | Touch down on esc, move 60px left, release | Row scrolled about 60px; nothing sent; focus unchanged. |
| A-12 | Drag versus tap | Touch down on ctrl, drag 60px, release | ctrl not armed (`aria-pressed="false"`). |
| A-13 | Drag versus tap | Touch down on tab, move 20px vertically, release | Nothing sent; page did not move. |
| A-14 | Drag versus tap | Touch down on tab, move 6px, release | Tab sent once (`\t`). |
| A-15 | Momentum (iPhone only) | Fling the row, tap a key while it is still moving | Row stops; nothing sent. A second tap sends. |
| A-16 | Hardware keyboard | Tab through the toolbar to "Right arrow" | The row scrolls so Right arrow is fully visible and clear of the fade; focus ring not clipped; Enter sends `\x1b[C`. |
| A-17 | Disabled bar | Slide, then tap a key | Row slides; nothing sent; keys `aria-disabled="true"`. |
| A-18 | Disconnected tab | Close the socket | Recovery row replaces the key bar (unchanged behaviour). |
| A-19 | Stored `keyBarKeys` equal to the old default | Load | Order equals the new default. |
| A-20 | Stored custom `["tilde","ctrl","up","enter","esc"]` | Load, 390 | Order unchanged; all five keys on the row with no overflow; no fade; a drag over the row is refused by pageScrollLock (page does not move). |
| A-21 | Settings, Key bar editor at 390 | Open | Divider after item 6 with the new text; the editor hint mentions sliding; no mention of More keys. |
| A-22 | Light and dark | Screenshot at rest and scrolled | Matches montage2: fades over the bar surface, no scrollbar visible. |
| A-23 | Pinch on the row (iPhone) | Pinch out | Page zooms (pinch-zoom allowed by `touch-action`). |

Tests to change: `e2e/key-bar.spec.ts` "fits the key row to 320/390px and opens More keys" becomes A-01/A-02/A-04 (no More panel); `App.test.tsx` row-count tests ("258px holds five 44px keys", "four keys at 320px") and "opens a labelled group that holds the keys that did not fit" are replaced by A-02 counting rendered keys (all 22) and capacity reporting; `KeyBarEditor.test.tsx` divider text.

## 5. Implementation notes for the featurebuilder (not code)

- KeyBar: drop `morePanelOpen`/`onMorePanelOpenChange`, the More button, the panel, the Escape listener and `useId`; render all keys; keep the ResizeObserver for capacity and fades; add the press guard (S-08) to `renderKey` only.
- App: remove the More panel state and the places that close it (Files, Actions).
- CSS: remove `.key-bar__key--more`, `.key-bar-panel*`, `.key-bar--panel-open`, `.app-toolbar--combined .key-bar-panel`, and `.key-bar-panel` in the keyboard-open rule. Replace the "It never scrolls" comment.
- terminalKeys: new `DEFAULT_KEY_ORDER` (S-01), `LEGACY_DEFAULT_KEY_ORDER_1`; settingsStore applies S-13.

## 6. Accessibility notes

All row targets are 44x44 or larger, and Keyboard and Actions are unchanged. Hand these to an accessibility audit: VoiceOver swipe order through 22 keys (long but linear; the toolbar name gives context); VoiceOver scrolling the row into view as focus moves; contrast of the faded key (it is an affordance, and the key becomes readable once slid clear); that `touch-action: pan-x pinch-zoom` does not block VoiceOver's three-finger scroll.

## 7. Open Items

- OI-1: removing More keys loses the panel that showed every key at once when the keyboard is down. Alternative: keep a fixed More button that opens the same full grid of all keys (not only the overflow), costing 68px of row width. Recommended: remove (S-03).
- OI-2: arrow order. Recommended ↑ ↓ ← → (S-01). Alternative ← ↑ ↓ →, which matches the user's earlier wording; at 390 it leaves ↓ under the fade at rest.
- OI-3: no scroll snap. If keys resting half under the left fade feel imprecise on the phone, try `scroll-snap-type: x proximity` with `scroll-snap-align: start` and `scroll-padding-inline: 0` on the snap axis. This needs an iPhone to judge.
- OI-4: the tap that stops a fling (S-08 `caught`) and the 10px threshold need checking on an iPhone.
- OI-5: the empty-order message has no panel to live in. Proposed: a muted line inside the row, "No keys. Add keys in Settings, Key bar."

## 8. DESIGN.md changes (proposed; featurebuilder applies)

```diff
@@ line 36 (icon map)
-... More keys and Reconnect keep visible text labels. ...
+... Reconnect keeps a visible text label. ...
@@ line 48 (Session phone)
-... the fit-to-width key bar (Keyboard first, `More keys` last, no horizontal scroll, overflow in a `More keys` panel capped at 40 percent of the visual viewport) stays above ...
+... the key bar (Keyboard fixed first, then a row of every key that slides sideways under the finger, with an edge fade where keys continue off screen) stays above ...
@@ line 49 (Short phone landscape)
-... the target and key bar share one top row when the keyboard opens. ...
+... the target, Keyboard, the sliding key row, and Actions share one top row when the keyboard opens; only the key row slides. ...
@@ line 57 (Key bar)
-- Key bar: measured keys are flexible, `flex: 1 1 44px`, so the row has no dead slot before More keys; capacity still counts 44px keys and 4px gaps. Keys cap at 64px (...). Glyph faces 16px. The More keys panel is a grid of `minmax(44px, 1fr)` columns filling the width.
+- Key bar: keys are fixed 44 by 44 with 4px gaps in a row that scrolls horizontally (`overflow-x: auto`, `overscroll-behavior-x: contain`, `touch-action: pan-x pinch-zoom`, no visible scrollbar, no snap). A 40px right fade while keys continue to the right and a 24px left fade once scrolled, as on Help topics. A drag never sends a key: a key sends on release only without pointercancel, within 10px of where it was pressed, and with the row unmoved. Focused keys scroll into view clear of the fades. Glyph faces 16px.
@@ line 66 (Phone touch)
-... with Keyboard first, ordered keys from Ctrl, Esc, Tab, Shift Tab, Up, Down, Enter, Backspace onward, and More keys last.
+... with Keyboard first and ordered keys from Ctrl, Esc, Tab, Enter, Up, Down, Left, Right, Backspace onward, sliding sideways.
@@ line 72 (Key bar editor)
-... A live divider shows which keys fit in the current row. Reset key bar restores defaults. Keyboard and More keys remain fixed. ...
+... A live divider shows which keys are visible without sliding on the current screen. Reset key bar restores defaults. Keyboard remains fixed. ...
```

USER-GUIDE (docs/USER-GUIDE.md 100-104), proposed: "The touch key bar starts with Keyboard, then a row of keys you can slide left and right; a fade at the edge shows there are more. Tap Ctrl or Alt once for the next key, twice to lock it, and a third time to turn it off. ... **Settings**, **Edit key bar** lets you reorder, add, remove, or reset keys. Keyboard stays fixed." Line 125: "the target, key row and Actions share a top row."

`npx @google/design.md lint`: not run (the project's DESIGN.md keeps its own layout).

## Unverified

Unverified: measurements and mockups come from a static Chromium harness with the real `app.css`, not from the running app or iOS Safari. Landscape safe-area insets were simulated. iOS behaviour is SUSPECTED and needs an iPhone check: pointercancel on pan, the fling-stopping tap (S-08 `caught`), `touch-action: pan-x pinch-zoom` gesture arbitration, mask rendering, and scroll-padding during focus scrolling. The 10px threshold is a convention, not tested. The e2e suite was not run (session rule). pageScrollLock compatibility comes from reading the code, not from a test.
