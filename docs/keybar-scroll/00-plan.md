# Key bar and toolbar cannot be slid on iPhone — bug lifecycle (trimmed)

Workflow: aiprompts docs/workflows/bug-lifecycle.md

- [x] 01 debugengineer: user report + screenshots -> root cause, fix, regression test (01-debugengineer.md)
- [x] 02 changereviewer: fix diff -> findings and verdict (02-changereviewer.md)

Skipped:
- bughunter: the bug is already reported by the user with screenshots.
- testengineer: debugengineer adds the regression test; broader coverage only if the review asks.

## Round 2 (user approved: allow panning while zoomed)

- [x] 03 debugengineer (resumed): finding F1, pageScrollLock blocks one-finger pans on a zoomed page -> fix + regression test (03-debugengineer-pan-lock.md)
- [x] 04 changereviewer (resumed): review the round 2 diff (04-changereviewer.md)

## Round 3 (user asked: all arrow keys on the first key bar; user chose "Arrows on one key", a 2x2 arrow pad)

Workflow: aiprompts change-to-existing-behavior, trimmed.
- [x] 05 uiuxdesigner: arrow pad key spec (superseded by 05b) (05-uiuxdesigner-arrow-pad.md) (approval)
- [x] 06 featurebuilder: build to the approved spec (06-featurebuilder-arrow-pad.md)
- [ ] 07 changereviewer: SKIPPED (usage limit; user asked to finish and push)
Skipped: behaviorspecengineer/testengineer (key bar behavior is already pinned by e2e/key-bar.spec.ts and KeyBarEditor tests), implementationplanner (one small task).

## Round 3 revision (user, after seeing the pad mockup)
User: "The arrows should be side by side not like that and the web should be able to be slide left or right on iPhone"
-> 2x2 pad rejected. Arrows are four separate keys side by side. The key row (bottom bar and the landscape combined toolbar) must slide left/right.
- [x] 05b uiuxdesigner (resumed): revise spec (05b-uiuxdesigner-scrolling-row.md)
User waived approval of 05b ("Skip the mockup approval and just build it").
- [x] 06 featurebuilder: build 05b (06-featurebuilder-scrolling-row.md)
- [ ] 07 changereviewer: SKIPPED (usage limit; user asked to finish and push)

## Release (user: "bump version commit to main and push when done")
- [x] 08 orchestrator: after 07 passes, VERSION -> 2026.12.17, merge branch into main, push main (triggers release workflow)
