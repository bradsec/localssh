# Session rules shared by every step

- Repo: /home/user/localssh. Frontend in frontend/ (React + Vite, Node 26).
- Dependencies are installed (frontend/node_modules, relay/node_modules).
- Unit tests: `cd frontend && npx vitest run --exclude "e2e/**"`.
- E2E: `cd frontend && npx playwright test <spec> --trace off --reporter=line`
  (builds the Go engine + test sshd itself; Chromium is pre-installed, never run `playwright install`).
  Screenshots/scratch go to /tmp/claude-0/s/279593587754/scratchpad.
- Lint/format: `cd frontend && npm run lint && npm run format:check` (fix with `npm run format`).
- Git: the orchestrator owns git. Do NOT branch, commit, stash, or reset.
  Untracked files under docs/keybar-scroll/ and frontend/e2e/zz-probe.spec.ts are expected.
- Kill any background processes you start (dev servers, sshd) before finishing.
- No real iPhone is available; only Playwright mobile emulation (Chromium, isMobile + hasTouch).
  Behaviour that depends on iOS Safari must be marked SUSPECTED / unverified.
