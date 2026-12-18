# 06 featurebuilder: scrolling key row

The featurebuilder session stopped on a usage limit before it wrote this report.
The orchestrator verified the working tree it left and recorded the results here.

- Change: the More button and its panel are removed. The key row (`.key-bar__keys`) slides
  sideways with edge fades. A key fires on release only if the press did not scroll the row,
  moved no more than 10px, and did not stop a fling (within 100ms of a scroll). The default
  order is now ctrl, esc, tab, enter, up, down, left, right, ... A stored order equal to the
  old default (LEGACY_DEFAULT_KEY_ORDER_1) loads as the new default. Custom orders are left as they are.
- Files: KeyBar.tsx (+ new KeyBar.test.tsx), App.tsx, app.css, terminalKeys.ts, settingsStore.ts,
  KeyBarEditor.tsx, helpTopics.ts, tests, e2e/key-bar.spec.ts, e2e/iphone-polish.spec.ts (More
  panel tests removed), new e2e/key-bar-row.spec.ts, DESIGN.md, docs/USER-GUIDE.md.
- Verified by the orchestrator (Node 22, Chromium at /opt/pw-browsers/chromium):
  - unit: Test Files 40 passed (40), Tests 582 passed (582) (baseline 556)
  - e2e: 120 passed (1.9m) (baseline 109)
  - npx oxlint: exit 0; format:check: "All matched files use the correct format."
- Unverified: behaviour on a real iPhone (pointercancel when a pan starts, the fling-catch timing,
  the fade rendering). Step 07 changereviewer was skipped: the user asked to finish, commit and push.
