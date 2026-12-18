# Debug Engineer

## Symptom and reproduction

The brief described "small-screen menu display and touch gesture issues". Onset and original device are unknown. Linux, Node 26.15.0, Chromium Headless Shell 156.0.8078.4, mobile touch emulation at 320 x 520.

From frontend, run `npm run test:e2e -- key-bar-row -g 'Actions fits'`. Connect to the test server, tap Actions, Clipboard, then About. Expect no horizontal scroll and About to open on the first tap. The panel overflowed by 2 CSS pixels and About stayed closed.

## Investigation

| ID | Hypothesis | Evidence | Result |
| --- | --- | --- | --- |
| H1 | Paste buttons force the panel wider | Removing the row reduced overflow from 2 to 0 | Confirmed |
| H2 | Textarea forces the panel wider | Removing the field left overflow at 2 | Ruled out |
| H3 | Pointerdown alone loses the tap | Blocking pointerdown alone still left Version hidden | Insufficient |
| H4 | Early dismissal on pointerdown or focusin moves the target | Deferring both within the panel until click restored the tap | Confirmed |

## Causes and changes

- H1. The global button rule at frontend/src/app.css:146 prevents wrapping. Two paste buttons plus their gap exceed the available row width. Line 2299 allows their labels to wrap.
- H4. A sibling control receives a press or focus outside the open disclosure. Its listener collapses the inline section before activation. The target moves and a single tap can fail.
- frontend/src/components/ClipboardMenu.tsx:39 and frontend/src/components/About.tsx:16 defer sibling dismissal until click within Actions. Outside presses and Escape retain their existing behavior.
- frontend/e2e/key-bar-row.spec.ts:529 checks width, a vertical drag starting over Files and one-tap switching in both directions.

## Evidence

Initial width and tap assertions before the fix, then after, followed by the expanded gesture test, using separate local relay ports.

```text
Expected: 0
Received: 2
Expected: visible
Received: hidden

1 passed (6.3s)
1 passed (7.2s)
```

Baseline `npm test` on Node 26 after Node 24 rejected --no-webstorage.

```text
Test Files  40 passed (40)
     Tests  582 passed (582)
```

Formatting on the four frontend files reported `All matched files use the correct format.` Git diff whitespace checks passed. Temporary probes removed. No commits.

## Related risks and unverified checks

- SUSPECTED MED. frontend/src/components/ClipboardMenu.tsx:39 and About.tsx:16 also govern presses on Settings and Help. The focused test covers the disclosures only.
- Unverified in this role run. Physical phones and native Safari gesture handling were unavailable. The coordinating agent owns full final suite verification, README and release notes. No changelog changes in this role.
