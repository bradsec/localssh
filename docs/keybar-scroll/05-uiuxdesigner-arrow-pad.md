# 05 uiuxdesigner: arrow pad key on the touch key bar

Designing: the touch-session key bar (portrait bottom row and short-landscape combined toolbar) for a self-hoster driving shells and coding-agent TUIs from an iPhone, doing cursor and history movement without the system keyboard's missing keys, vibe calm and precise, on responsive web (iPhone Safari, portrait 320 to 440 CSS px, landscape 844 to 932), design system `DESIGN.md` (locked; edits proposed in section 8, not applied).

Mode: targeted refinement. Surface mode: Operate. No new visual direction, idea, or tokens; the pad reuses `.key-bar__key` tokens (`--border`, `--surface-subtle`, `--text`, `--radius-control`, `--focus`, mono 16px glyphs).

Evidence read: `frontend/src/components/KeyBar.tsx`, `frontend/src/terminalKeys.ts`, `frontend/src/components/KeyBarEditor.tsx`, `frontend/src/storage/settingsStore.ts`, `frontend/src/app.css` (key bar 1133-1280, combined toolbar 1283-1360, keyboard-open padding 3128-3135, global `button { min-height: 44px }` 138-143), `frontend/src/App.tsx` 341-345 and 922-980, `frontend/e2e/key-bar.spec.ts`, `frontend/src/App.test.tsx` 900-960 and 1790-1830, `DESIGN.md`, `PRODUCT.md`, `docs/USER-GUIDE.md` 98-125, `docs/mobile-touch/22-uiuxdesigner-iphone-polish.md` (key bar parts), user screenshots `90b5889d` (landscape: keyboard, ctrl, esc, tab, enter, up, More) and `f8e9eba0` (portrait: keyboard, ctrl, esc, tab, enter, up, More cut off by the page-width bug handled in steps 01-04).

Measurements: a static Chromium harness loading the real `app.css` plus the proposed CSS, rendering the key bar DOM at each width and in the combined toolbar with simulated landscape safe-area insets (Chromium cannot emulate `env(safe-area-inset-*)`, so the insets were set by hand to 47px and 59px). Files: `/tmp/claude-0/s/279593587754/scratchpad/pad/harness.html`, `/tmp/claude-0/s/279593587754/scratchpad/pad/proposed.css`, `/tmp/claude-0/s/279593587754/scratchpad/pad/measure2.mjs`, mockups `/tmp/claude-0/s/279593587754/scratchpad/pad/montage.png` and `/tmp/claude-0/s/279593587754/scratchpad/pad/shot-<width>-<inset>-<current|proposed>-<dark|light>.png`. The harness reproduces today's capacities that the e2e and unit tests pin (320: 4 keys, 390: 5 keys) and the 5 keys seen in the landscape screenshot, so its numbers are trusted for layout; it is not the app and not iOS Safari.

## 1. Read and dials

- Correction to the brief: at 390px portrait the row holds 5 key slots, not 6 (measured keys area 258px, `floor((258 + 4) / 48) = 5`; pinned by `e2e/key-bar.spec.ts` "fits the key row to 390px" and `App.test.tsx` "258px holds five 44px keys"). Today's 390 row is ctrl, esc, tab, enter, up; down, left, right are in More. HIGH.
- Consequence: ctrl, esc, tab, enter and four arrows can only share a 390px row if the four arrows take one slot. The user's choice (one key, 2x2) is therefore the only option that meets the request at 375 and 390. HIGH.
- VARIANCE 1: an existing control row; convention and consistency with neighbouring keys win.
- DENSITY 8: a key strip on a phone; every pixel of width is a key.
- MOTION 1: no animation; press feedback is the existing instant `:active` fill.

## 2. Inventory, idea, flow

- Material inventory and idea sentence: N/A (targeted refinement; DESIGN.md's idea is unchanged).
- Flow: unchanged. Keyboard toggle first, ordered keys as fit, More keys last; overflow opens in the More keys panel. The pad is one more ordered key.

## 3. Decisions

Format: ID | decision | rationale | CONFIDENCE (evidence)

D-01 | The pad is a 2x2 grid in one key slot: top row `←` `↑`, bottom row `↓` `→`. DOM, tab and reading order: Left, Up, Down, Right. | Honours the user's choice (one key, 2x2, listed as ← ↑ ↓ →). In this arrangement every arrow sits on the outer edge it points to (left cell left column, up cell top row, down cell bottom row, right cell right column), so the face maps to direction without a legend. Up and Down are diagonal, the unavoidable cost of 2x2. | MED (spatial-mapping convention; not tested with users).

D-02 | Every row key, the Keyboard toggle, More keys and the pad become 48px tall (was 44px); the bar's vertical padding drops from 6px to 4px, so the bar stays 57px (portrait, with its 1px top border) and 56px in the combined toolbar. Measured: portrait bar 57 -> 57, combined header 57 -> 57 at 844 and 932. | A 2x2 inside a 44px key gives 22px rows, below the WCAG 2.2 SC 2.5.8 (AA) 24 by 24 minimum, and the spacing exception does not rescue adjacent 22px cells. 48px gives each row exactly 24px with no change to the bar's height or the terminal's rows. 4px is on the DESIGN.md spacing scale. | HIGH (measured in harness; arithmetic).

D-03 | Pad width: basis and minimum 48px, `flex-grow: 2` (other keys keep `flex: 1 1 44px`), maximum 96px. Each arrow cell is half the pad: at least 24 by 24, measured 24.5x24 (375), 27x24 (390), 25.4x24 (430), 27.5x24 (844 at 47px inset), 24.9x24 (844 at 59px inset), 26.1x24 (932). | 48 is the smallest width giving 24px columns; growth 2 hands the pad the larger share of the leftover width because its cells are the smallest targets on the bar. | HIGH (measured).

D-04 | Arrow cells are below DESIGN.md's "all key controls 44 by 44" rule and Apple HIG's 44pt guidance; they meet the WCAG 2.2 AA 24px minimum by size, not by the spacing exception. This deviation needs the user's approval (OI-1). Every other key keeps 44px or more wide and gains height. | The user asked for all four arrows on the first bar and chose one key; at 375/390 there is no geometry that gives four 44pt arrows plus ctrl, esc, tab and enter in 258px. Closest compliant design. | HIGH on the conflict (arithmetic); usability risk of adjacent 24px cells (mis-tapping Up for Left, Down for Right) is MED, untested on a real thumb.

D-05 | Hit areas: each cell's border box is its target, edge to edge with its neighbours, no dead gaps and no overlap. The pad's frame and the cross dividers are drawn inside the cells (inset box shadows or a 1px border inside a border-box cell), never as gaps between them. | Gaps would shrink cells under 24px; overlapping hit areas would send two arrows. | HIGH.

D-06 | Key model: a new key id `arrows` in `KEY_BAR_KEYS` (face `←↑↓→` for the editor only, spoken name `Arrow keys`). The bar renders it as the pad. `up`, `down`, `left`, `right` stay in `KEY_BAR_KEYS` so the editor's "Not in key bar" list still offers full-size single arrows. | Keeps the user-orderable list a flat list of items, so the editor, Reset, and the capacity divider work unchanged. Keeping the single arrows gives a user who finds 24px cells too small a full-width Up and Down as a fallback (mitigation for D-04). | MED (judgement; the alternative, deleting the single ids, is simpler but removes that fallback).

D-07 | New `DEFAULT_KEY_ORDER`: ctrl, esc, tab, enter, arrows, backspace, shift-tab, alt, ctrl-c, ctrl-d, ctrl-z, home, end, pipe, slash, tilde, dash, text-smaller, text-larger. `up`, `down`, `left`, `right` leave the default (they are in the pad). | Enter keeps fourth place as today; the pad takes the fifth slot where Up was, so at 375 to 393 the row is exactly the user's eight functions. | HIGH (follows the user's choice and measured fit).

D-08 | Migration of stored orders, once, with a stored marker (`keyBarVersion: 2` beside `keyBarKeys` in `terminalSettings`; absent means version 1):<br>(a) stored order equals the old default exactly -> new default;<br>(b) otherwise, if the order contains any of up, down, left, right and no `arrows`: put `arrows` at the index of the first of those four, remove all four;<br>(c) if it contains none of the four, leave it unchanged (the user removed the arrows on purpose);<br>then save with `keyBarVersion: 2`. A version-2 order is never migrated again, so a user who later removes the pad or re-adds a single Up keeps that choice. | `saveTerminalSettings` writes the whole settings object, so anyone who changed font size or theme has the old default stored as `keyBarKeys`; without migration the requesting user would not see the pad (their bar in both screenshots is the default order). A marker is needed because "no `arrows` in the list" alone would re-insert the pad after a deliberate removal. | HIGH that migration is needed (code read); MED on rule (b) for custom orders (judgement).

D-09 | Capacity: replace the "N keys of 44px" count with a greedy width fit over the ordered list: item width is 44 for a key and 48 for the pad, with 4px gaps; take items in order while `sum(widths) + 4 * (n - 1) <= rowWidth`; stop at the first item that does not fit (never skip ahead; the row stays a prefix of the order, as today). KeyBar keeps the measured row width in state and recomputes the count when either the width or the key list changes; `onCapacityChange` reports the item count, so the editor's divider index stays correct. | The pad is wider than a key, so a count of slots would let it overflow the row by 4px. Recomputing on key changes matters because the editor reorders while the bar is mounted. | HIGH (code read; harness fit matches the formula at every width).

D-10 | In the More keys panel the pad spans 2 columns and 2 rows (`grid-column: span 2; grid-row: span 2`), so each arrow cell is at least 44 by 44 there. No `dense` packing (it would break DOM vs visual order). | When the pad overflows (320px, or a custom order that puts it late) the panel has room for full-size arrows. A possible empty cell at the end of the row before the pad is accepted. | MED (layout judgement; hole is LOW severity).

D-11 | Interaction is identical to the single arrow keys today, per cell: `preventDefault` on pointerdown and mousedown (terminal keeps focus, keyboard stays up), act on pointerup, `click` with `detail === 0` for keyboard activation. Touch pointers are implicitly captured by the pressed cell, so sliding off a cell and releasing still sends the arrow first pressed; no slide-to-change. No auto-repeat on hold (the bar has none today; KeyBar has no timer). Each press sends the same `cursor` sequence through `keySequence`, honouring application cursor mode. | Changing press semantics on one key would make the bar inconsistent. | HIGH (code read: `renderKey`, no `setInterval`).

D-12 | Modifiers: unchanged path. Ctrl armed once then an arrow: the arrow's escape sequence passes through unchanged (ctrl applies only to one character) and the once-armed ctrl is spent. Alt armed once then an arrow: ESC prefix is added (word movement in readline), alt is spent. Locked modifiers stay locked. | Same as the single arrow keys via `applyModifiers`. | HIGH (code read).

D-13 | Accessibility: the pad is `role="group"` with `aria-label="Arrow keys"` inside the `Terminal keys` toolbar; each cell is a `<button type="button">` with its existing accessible name (`Left arrow`, `Up arrow`, `Down arrow`, `Right arrow`), glyph `aria-hidden`, each a separate tab stop in DOM order, `aria-disabled` mirroring the bar's `disabled` like every other key. Visible focus follows DESIGN.md: 3px `--focus` outline, 2px offset, cell raised (`position: relative; z-index: 1`) so its outline paints over neighbours; the pad must not use `overflow: hidden` (it would clip the outline), so the corner cells carry the 6px corner radii instead. | Keeps existing names, so tests and assistive tech that know "Up arrow" keep working. | HIGH.

D-14 | Visual: pad frame matches `.key-bar__key`: 1px `--border`, `--radius-control` 6px, `--surface-subtle` fill; 1px `--border` cross dividers; glyphs mono 16px (`.key-bar__key--glyph` rule), `--text`. Pressed cell: `--border` fill (the existing `.key-bar__key:active`). Default/active/focus are per cell; disabled has no visual change beyond today's keys (none). Light and dark use the same tokens; mockups in both schemes. | No new tokens. | HIGH (rendered in both schemes).

## 4. Expected row contents (default order, keyboard and More fixed)

Keys area = viewport width - 132px in portrait (8px side padding x2, Keyboard 44, More 64, two 4px gaps); combined toolbar measured.

| Viewport | Keys area | Row today | Row with pad | In More (first items) |
|---|---|---|---|---|
| 320 portrait | 188 | ctrl esc tab enter | ctrl esc tab enter | arrows, bksp, shift-tab... |
| 375 portrait | 243 | ctrl esc tab enter up | ctrl esc tab enter arrows | bksp, shift-tab... |
| 390 / 393 portrait | 258 / 261 | ctrl esc tab enter up | ctrl esc tab enter arrows | bksp, shift-tab... |
| 402 portrait | 270 | ctrl esc tab enter up | ctrl esc tab enter arrows | bksp... |
| 430 / 440 portrait | 298 / 308 | ctrl esc tab enter up down | ctrl esc tab enter arrows bksp | shift-tab, alt... |
| 844x390 combined, 47px insets | 261 | ctrl esc tab enter up | ctrl esc tab enter arrows | bksp... |
| 844x390 combined, 59px insets | 245 | ctrl esc tab enter up | ctrl esc tab enter arrows | bksp... |
| 932x430 combined, 59px insets | 303 | ctrl esc tab enter up down | ctrl esc tab enter arrows bksp | shift-tab... |

At 320 the pad needs 192px for the first five items and has 188, so it is the first item in More (as Up is today). Width 320 is the DESIGN.md minimum, not a current iPhone.

Wireframe, 390 portrait (CSS px):

```
| 8 |[ KB 44 ]4[ctrl 47]4[esc 47]4[tab 47]4[ ⏎ 47]4[ ← | ↑ ]4[ More 64 ]| 8 |
                                                  [ ↓ | → ]
                                                  pad 54x48, cells 27x24
bar: 1 border + 4 + 48 + max(4, safe-area-bottom)
```

## 5. Responsive and states

- Keyboard up (`data-keyboard="open"`): bottom padding becomes 4px (was 6px) in the rule at app.css 3132-3135, keeping the 57px bar. Keyboard down: bottom padding `max(4px, env(safe-area-inset-bottom))`.
- Combined short landscape: `.app-toolbar--combined .key-bar { padding: 4px 0 }`; keys 48px; toolbar stays 57px; pad fits at 844 and 932.
- Panel open: `.key-bar--panel-open` bottom padding 4px; panel keys stay 44px tall, pad spans 2x2 cells.
- Empty order: unchanged message. Disconnected: recovery row replaces the bar, unchanged. Loading/error: N/A for this control.
- Reduced motion: N/A (no motion added).

## 6. Accessibility notes

- Targets: arrow cells 24 by 24 minimum on the row (WCAG 2.2 SC 2.5.8 AA met by size), 44 by 44 in the panel; all other keys 44+ wide by 48 tall.
- Names unchanged; group label `Arrow keys`; focus visible per D-13.
- Hand to an accessibility audit: VoiceOver on iOS Safari announcing "Arrow keys, group" then each arrow; focus ring not clipped at the pad edges; contrast of `--border` dividers in both schemes (they are decorative, the glyph carries identity).

## 7. Acceptance scenarios

Unit (vitest, `App.test.tsx` row-width stub) and e2e (`e2e/key-bar.spec.ts`, Chromium emulation) can check these.

| ID | Viewport / state | Action | Expected |
|---|---|---|---|
| A-01 | 390x844 portrait, default order | Connect | Row buttons, in order: ctrl, Escape, Tab, Enter, Left arrow, Up arrow, Down arrow, Right arrow; group "Arrow keys" exists inside toolbar "Terminal keys"; More keys last; no horizontal scroll on bar or page. |
| A-02 | 375x667 portrait | Connect | Same row as A-01. |
| A-03 | 430x932 portrait | Connect | A-01 row plus Backspace after Right arrow. |
| A-04 | 320x700 portrait | Connect, open More keys | Row: ctrl, Escape, Tab, Enter; group "Arrow keys" is the first item in the More keys panel; each arrow cell there is at least 44x44. |
| A-05 | 844x390 and 932x430 landscape, keyboard open (combined toolbar) | Connect, raise keyboard | Toolbar row holds target, Keyboard, ctrl, Escape, Tab, Enter, the four arrows (932 adds Backspace), More keys, Actions; header height unchanged at 57px. |
| A-06 | Any width where the pad shows | Measure each arrow cell | width >= 24 and height >= 24; cells do not overlap; pad height 48; bar height 57 portrait (unchanged from today). |
| A-07 | 390, keyboard up, terminal focused | Tap Up arrow, then Enter | Bytes `\x1b[A\r` sent; terminal input still focused; keyboard stays up (no blur). |
| A-08 | 390, application cursor mode on | Tap Left arrow | Bytes `\x1bOD`. |
| A-09 | 390, ctrl tapped once (armed) | Tap Right arrow | Bytes `\x1b[C`; ctrl returns to off. |
| A-10 | 390, alt armed once (alt in row via custom order) | Tap Left arrow | Bytes `\x1b\x1b[D`; alt returns to off. Alt locked: stays locked after the press. |
| A-11 | 390, keyboard down | Tap Down arrow | Bytes `\x1b[B`; keyboard state after the press is the same as for a single Down key today (the pad adds no focus change). |
| A-12 | Hardware keyboard | Tab to Up arrow, press Enter | Bytes `\x1b[A`; focus ring visible and not clipped. |
| A-13 | Bar `disabled` | Tap any arrow cell | Nothing sent; each cell has `aria-disabled="true"`. |
| A-14 | Touch | Press Left arrow, slide onto Up, release | One `\x1b[D` sent (implicit capture), not Up. |
| A-15 | Hold an arrow for 1s | Hold then release | Exactly one sequence (no auto-repeat). |
| A-16 | Stored `keyBarKeys` = old default, no `keyBarVersion` | Load app | Order becomes the new default; stored `keyBarVersion: 2`. |
| A-17 | Stored custom `["tilde","ctrl","up","enter","esc"]`, no version | Load app | Order `["tilde","ctrl","arrows","enter","esc"]`; version 2 saved. |
| A-18 | Stored custom order with none of the four arrows, no version | Load app | Order unchanged; version 2 saved. |
| A-19 | Version 2, user removes Arrow keys in the editor | Reload | Order still has no `arrows`. |
| A-20 | Settings, Key bar editor | Open | "Arrow keys" row with face `←↑↓→` at position 5; Up arrow, Down arrow, Left arrow, Right arrow listed under "Not in key bar", each addable; divider at the item count the bar reports (5 at 390, 4 at 320). |
| A-21 | Editor at 390 | Move Arrow keys up to position 1 | Bar row becomes arrows, ctrl, esc, tab, enter (capacity recomputed with the new order, divider still after 5 items). |
| A-22 | Light and dark scheme | Screenshot | Pad frame, dividers and glyphs use the same tokens as neighbouring keys. |

Existing tests that change: `App.test.tsx` "recalls and runs a command" and "sends a key from the bar" still find `up arrow` (now in the pad); `e2e/key-bar.spec.ts` line 115 stored order `["tilde","ctrl","up","enter","esc"]` migrates per A-17, so its Up press still works through the pad; row-count assertions that count buttons in `key-bar-row` (A-01 has 8 buttons in 5 items) must count items or names, not buttons.

## 8. DESIGN.md changes (proposed; featurebuilder applies)

```diff
@@ Session phone (line 48)
-... the fit-to-width key bar (Keyboard first, `More keys` last, no horizontal scroll, overflow in a `More keys` panel capped at 40 percent of the visual viewport) stays above ...
+... the fit-to-width key bar (Keyboard first, `More keys` last, no horizontal scroll, overflow in a `More keys` panel capped at 40 percent of the visual viewport; the four arrows share one 2x2 arrow pad key) stays above ...
@@ Key bar (line 57)
-- Key bar: measured keys are flexible, `flex: 1 1 44px`, so the row has no dead slot before More keys; capacity still counts 44px keys and 4px gaps. Keys cap at 64px (...). Glyph faces 16px. The More keys panel is a grid of `minmax(44px, 1fr)` columns filling the width.
+- Key bar: keys are 48px tall with 4px bar padding above and below (bar height unchanged at 57px). Measured keys are flexible, `flex: 1 1 44px`, capped at 64px. Capacity is a greedy width fit in order: 44px per key, 48px for the arrow pad, 4px gaps; the row is always a prefix of the order. Glyph faces 16px. The More keys panel is a grid of `minmax(44px, 1fr)` columns filling the width.
+- Arrow pad: one key holding Left, Up / Down, Right as a 2x2 grid (group "Arrow keys", each arrow its own named button). On the row it is 48px minimum, grows at twice the rate of other keys, caps at 96px; each cell is at least 24 by 24 CSS px with no gaps between cells. In the More keys panel it spans 2 columns and 2 rows, so each cell is at least 44 by 44.
@@ Targets (line 60)
-... and key controls have at least 44 by 44 CSS px hit regions. Exception: Files panel rows ...
+... and key controls have at least 44 by 44 CSS px hit regions. Exceptions: arrow pad cells on the key bar row are at least 24 by 24 (WCAG 2.2 SC 2.5.8 minimum; approved by the user to fit all four arrows on the first bar, see docs/keybar-scroll/05), and Files panel rows ...
@@ Phone touch (line 66)
-... with Keyboard first, ordered keys from Ctrl, Esc, Tab, Shift Tab, Up, Down, Enter, Backspace onward, and More keys last.
+... with Keyboard first, ordered keys from Ctrl, Esc, Tab, Enter, Arrow pad, Backspace onward, and More keys last.
```

The line-60 exception text is conditional on OI-1. `npx @google/design.md lint`: not run (DESIGN.md uses the project's own layout, which is kept per the brief).

USER-GUIDE (docs/USER-GUIDE.md line 100-104), proposed sentence after "...between Keyboard and **More keys**.": "The four arrow keys share one key, a small pad with Left and Up on top and Down and Right below." and in the Settings sentence: "The editor also offers single Up, Down, Left and Right keys."

## 9. Open Items

- OI-1 (needs user approval): the arrow cells on the bar are 24 to 27 CSS px wide by 24 tall, below the 44px size every other key has and below Apple's 44pt guidance; they meet the WCAG 2.2 AA 24px minimum. This is the cost of four arrows plus ctrl, esc, tab and enter on one row at 375 to 393px. If mis-taps are a problem in use, two fallbacks exist without a redesign: move a single full-size Up/Down in via Settings, Key bar, or ask for a wider pad that drops Enter or Tab to More.
- OI-2: at 320px wide (iPhone SE 1st generation size) the pad does not fit and opens from More keys, the same place Up is today. Accept, or ask for the pad ahead of Enter (it still would not fit at 320; no change possible without shrinking keys under 44px).
- OI-3: hold-to-repeat arrows (for moving across a long command line) are not added; no key repeats today. Ask if wanted; it is a separate behaviour change.
- OI-4: custom-order migration rule D-08(b) replaces the first single arrow with the pad. Confirm that suits the user's own saved order, if they have a custom one.

## Unverified

Unverified: all measurements are from a static Chromium harness with real `app.css`, not the running app and not iOS Safari; safe-area insets in landscape were simulated (47px and 59px) because Chromium does not emulate `env(safe-area-inset-*)`; real-thumb accuracy on 24px cells (D-04, MED) is untested; implicit pointer capture on iOS Safari for A-14 is SUSPECTED, not observed; VoiceOver grouping announcement is not checked; the e2e suite was not run (session rule).
