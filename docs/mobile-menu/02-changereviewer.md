# Change review

## Change and intent

HEAD 64cd580 to working tree, 13 tracked files, +381/-148. Keep Actions usable at 320px during scrolling and single-tap section changes. Prepare release 2026.12.18 with dependency updates.

## Verdict

APPROVE, MED confidence. The regression reproduces both original failures and covers both switch directions. Impact medium for compact sessions, likelihood low, protection moderate given Chromium emulation, recoverability high by reverting with no migration.

## Findings

None.

## Callers and siblings

- frontend/src/App.tsx:800-847 shares Clipboard and About with the desktop toolbar. Only controls inside frontend/src/components/ActionsMenu.tsx:66 defer sibling dismissal until click. Tabbing inside Actions now leaves the disclosure open until activation. Outside focus and Escape retain their handlers.
- frontend/src/components/ClipboardMenu.tsx:39 and frontend/src/components/About.tsx:16 remove listeners on cleanup. Files, Disconnect and Settings close Actions after activation. Help has separate focus handling.
- frontend/src/app.css:2299 limits wrapping to clipboard row buttons. frontend/e2e/key-bar-row.spec.ts:529 checks overflow, drag scrolling and switching.
- README.md, docs/USER-GUIDE.md and VERSION reflect usage and release changes. Both Dockerfiles match engine/go.mod at Go 1.27.5.

## Check results

Coordinator logs for frontend and relay respectively, each with the same audit and formatting summaries.

```text
found 0 vulnerabilities
All matched files use the correct format.
 Test Files  40 passed (40)
      Tests  582 passed (582)
✓ built in 363ms
 Test Files  7 passed (7)
      Tests  185 passed (185)
```

Engine log and focused browser result from 01-debugengineer.md

```text
ok  	engine/remotefiles	3.619s
ok  	engine/sshclient	16.817s
ok  	engine/vault	2.349s
ok  	engine/writequeue	1.012s
Your code is affected by 0 vulnerabilities.
This scan also found 0 vulnerabilities in packages you import and 1
vulnerability in modules you require, but your code doesn't appear to call these
vulnerabilities.
1 passed (7.2s)
```

## Unverified

Full browser suite still running at review time. No independent server runs, physical phone, native Safari or Docker build in this review. Coordinator owns execution. Skimmed generated frontend and relay package locks and engine/go.sum without independently verifying every hash.

## Final verification

All 121 combined Chromium tests passed, including the 320px touch drag.
A separate WebKit probe passed at 320 x 520, 375 x 667 and 667 x 310.
It checked Clipboard width, switching to About and back, and opening
Settings from Clipboard. Physical iOS devices and native keyboard behavior
remain unverified.
