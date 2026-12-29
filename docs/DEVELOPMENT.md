# Development

| Path | What it is |
| ---- | ---------- |
| `engine/` | Go SSH engine compiled to WebAssembly, plus a test SSH server |
| `relay/` | Node WebSocket-to-TCP relay |
| `frontend/` | React and Vite UI with the xterm.js terminal |

Requires Go 1.27.5 and Node.js 26. From the repository root:

```bash
cd engine
go test ./...
GOOS=js GOARCH=wasm go vet ./...
./build.sh
cd ../relay
npm ci && npm test && npm run lint && npm run format:check && npm run build
cd ../frontend
npm ci && npm test && npm run lint && npm run format:check && npx tsc -b && npm run build
npm run test:e2e
```

The browser suite starts its own test SSH server and relay. For interactive
development, after `./build.sh`, run `npm run relay:local` in `relay/` and
`VITE_RELAY_WS_URL=ws://127.0.0.1:8787 npm run dev` in `frontend/`. See the
component READMEs for details.

## Versioning and releases

Versions are calendar dates, `YYYY.MM.DD`, with `.N` for same-day releases. The
`VERSION` file is the only place the version lives; the About panel shows the
running version.

Changing `VERSION` on `main` runs the [Release workflow](../.github/workflows/release.yml):
it runs every check, publishes multi-platform frontend, relay, and combined
images to GitHub Container Registry, and creates the matching GitHub release.
`latest` is promoted only after all versioned images are built and attested.
The [Quality workflow](../.github/workflows/quality.yml) runs on pull requests and
pushes to `main`.
