# localssh

An SSH client that runs in the browser. The SSH engine is compiled to
WebAssembly and runs in the page, so the handshake, authentication, and
host-key verification all happen on your device.

Browsers cannot open raw TCP sockets, so a small relay forwards bytes between
the page and the SSH server. It only ever sees the encrypted SSH stream: it
never sees your password, and it cannot impersonate a server without failing
the host-key check in the browser.

If you find this useful, please consider starring the repository.

## Features

- **Browser-native SSH.** Password or private-key login, host-key checks, and
  terminal I/O stay between the browser and the SSH server.
- **Known-host verification.** First connections show the SHA-256 fingerprint;
  a changed key produces a separate warning before anything continues.
- **Encrypted saved hosts.** The optional [address book](#address-book) is
  encrypted under a master password before it reaches browser storage.
- **Multiple terminals.** Each tab has its own SSH session, and sessions can
  survive a short trip away from the page.
- **SFTP files.** Browse, filter, upload, and download from a side panel next to
  the terminal.
- **Configurable terminal.** Fonts, size, line height, colour schemes, and
  per-host overrides. The interface follows your device's light or dark mode.
- **Phone and tablet ready.** A [touch key bar](#key-bar), sticky Ctrl and Alt,
  gestures, a [clipboard menu](#clipboard), and 44px touch targets.
- **Self-hosted.** One Docker container serves the page and relay. Allowlists
  and limits constrain which hosts, ports, and how many sessions the relay
  accepts.
- **No accounts.** No application login or credential server. Typed passwords
  are never stored.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img src="screenshot1.png" alt="The localssh connection form with password and private key options beside the Saved hosts panel">
</picture>

[Light mode](screenshot1.png) · [Dark mode](screenshot-dark.png) · [Phone clipboard menu](screenshot-clipboard.png)

The [user guide](docs/USER-GUIDE.md) covers everyday use: connecting, saved
hosts, terminals, files, touch controls, and the clipboard. The same topics are
in the app under **Help**.

## Install with Docker

The combined image serves the page and `/relay` on one port. This binds to
the Docker host's loopback address only:

```bash
docker run -d --name localssh -p 127.0.0.1:9080:80 ghcr.io/bradsec/localssh:latest
```

Open <http://localhost:9080>.

To use Compose instead, from a checkout:

```bash
git clone https://github.com/bradsec/localssh.git
cd localssh
docker compose -f compose.all-in-one.yaml up -d   # combined image
docker compose up -d                              # or: separate frontend and relay images
```

The [two-image Compose file](compose.yaml) runs the frontend and relay as
separate containers, with the frontend proxying `/relay`. Both Compose files
bind to `127.0.0.1` by default.

### Update

```bash
cd localssh
git pull
docker compose pull
docker compose up -d
docker image prune   # optional: remove old images
```

Add `-f compose.all-in-one.yaml` for the combined Compose file. For `docker
run`, pull the image and recreate the container with the same options.
Recreating a container disconnects its SSH sessions. Check `compose.yaml` and
`.env.example` for changes before updating your own `.env`.

Compose tracks `latest`. To pin a release from the
[releases page](https://github.com/bradsec/localssh/releases), set it in
`.env` (two-image Compose) or edit the image reference (combined image):

```dotenv
LOCALSSH_VERSION=YYYY.MM.DD
```

### Stop or remove

```bash
docker compose down                              # stop and remove containers
docker compose down --rmi all --remove-orphans   # also remove the images
docker rm -f localssh                            # for the docker run install
```

These leave the checkout and `.env` in place.

### Access from a local network

One server can serve every device on the LAN. Each visitor's browser runs its
own SSH engine and keeps its own known hosts and address book.

Use trusted HTTPS for LAN access. Plain HTTP on a LAN can be modified in
transit before the SSH engine runs, and browsers restrict the
[Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)
outside a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).
`http://localhost` counts as secure; a LAN address does not.

Give the server a stable address, then configure it:

```bash
cp .env.example .env
```

```dotenv
BIND_ADDRESS=0.0.0.0
FRONTEND_PORT=9080
ALLOWED_ORIGINS=*
ALLOWED_HOSTS=server.example.com,*.internal.example
ALLOWED_PORTS=22
```

Run `docker compose up -d`, allow inbound TCP `9080` from the LAN in the
server firewall, and open `http://<server-address>:9080` from another device.

**Why `ALLOWED_ORIGINS=*`:** visitors reach the server by IP, short hostname,
or `.local` name, and an exact list must name every one (a DHCP change breaks
it). The cost is that any page open in a visitor's browser can also reach the
relay and dial your allowlisted hosts, so `ALLOWED_HOSTS` is the boundary that
matters. Keep it to the hosts you intend, never `*`. To use an exact list
instead, include every URL people use, with scheme and port:

```dotenv
ALLOWED_ORIGINS=http://192.168.1.20:9080,http://server.local:9080,http://localhost:9080
```

A hostname in `ALLOWED_HOSTS` trusts DNS for that name: whoever controls the
DNS can point it at any internal address. Prefer IPs or names under DNS you
control, and restrict the server's outbound traffic to your SSH targets.

> [!WARNING]
> Do not expose this service directly to the internet. The relay has no user
> authentication, so anyone who can reach it can connect to `ALLOWED_HOSTS`.
> Put an internet-facing deployment behind an authenticated HTTPS reverse
> proxy.

### HTTPS

The combined image serves HTTPS and WSS on its port when `TLS_CERT_FILE` and
`TLS_KEY_FILE` both point to readable files in the container. Mount the
certificate and key and set both variables. The certificate must be trusted by
every client: [mkcert](https://github.com/FiloSottile/mkcert) can issue one
from a local CA (install the CA on each client; never share its private key).
A reverse proxy such as Caddy also works; allow WebSocket upgrades on `/relay`.

### When a browser cannot connect

Browsers hide why a WebSocket handshake failed, so the page can only say the
relay was unreachable. The relay logs the reason:

```bash
docker compose logs relay
```

A refused origin means the visitor's address is missing from
`ALLOWED_ORIGINS`. A refused target means the host or port is not in
`ALLOWED_HOSTS` or `ALLOWED_PORTS`. At `MAX_SESSIONS`, close a terminal and
retry.

### Changing ports

Keep `ALLOWED_ORIGINS` in step with the port, then run `docker compose up -d`:

```dotenv
FRONTEND_PORT=9180
ALLOWED_ORIGINS=http://localhost:9180,http://127.0.0.1:9180
```

## Configuration

Set these in `.env` (copied from `.env.example`).

| Variable | Default | Meaning |
| -------- | ------- | ------- |
| `LOCALSSH_VERSION` | `latest` | Image tag for both images in two-image Compose. |
| `BIND_ADDRESS` | `127.0.0.1` | Host interface for the web port. `0.0.0.0` for LAN access. |
| `FRONTEND_PORT` | `9080` | Host port for the web interface. |
| `ALLOWED_ORIGINS` | two-image: local frontend URLs; combined: same-origin check | Browser origins allowed to use the relay. Exact scheme, host, and port, or `*` for any. |
| `PUBLIC_HOSTS` | unset | Combined image only. Public hostnames (no port) accepted by the default same-origin check. |
| `ALLOWED_HOSTS` | `*` | Target hosts. `*.example.com` matches subdomains, not the bare name. |
| `ALLOWED_PORTS` | `22` | Target TCP ports. |
| `MAX_SESSIONS` | `256` | Active plus detached sessions. At the limit the oldest detached session is evicted; if none are detached, new connections are refused. |
| `KEEPALIVE_MAX_SECONDS` | `3600` (`0` with explicit `ALLOWED_ORIGINS=*`) | Longest time a detached session is held. `0` disables resume; `unlimited` holds until eviction, restart, or server close. |
| `TARGET_CONNECT_TIMEOUT_MS` | `10000` | Timeout for the relay's TCP connection to the target. |
| `PORT` | `80` combined, `8787` standalone relay | Listener port inside the container. |
| `HOST` | `0.0.0.0` | Listener interface inside the container. |
| `TLS_CERT_FILE`, `TLS_KEY_FILE` | unset | Combined image only. Set both for HTTPS and WSS. |
| `STATIC_ROOT` | `/app/frontend` | Combined image static files; for tests and development. |

Compose reads `.env` for
[interpolation](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation);
the combined Compose example does not pass every variable into its container.

**Same-origin check (combined image).** With `ALLOWED_ORIGINS` unset, the relay
accepts pages served from IP addresses, `localhost`, single-label names, and
names ending in `.local`, `.lan`, `.home.arpa`, or `.internal`. Serving under
your own domain? Set `PUBLIC_HOSTS=app.example.com`: matching Origin and Host
headers alone does not stop DNS rebinding. An explicit `ALLOWED_ORIGINS` list
ignores `PUBLIC_HOSTS`.

**Session resume.** Explicit `ALLOWED_ORIGINS=*` turns resume off unless
`KEEPALIVE_MAX_SECONDS` is also set. The relay reports its support at
`GET /capabilities` (combined image or standalone relay) or
`GET /relay/capabilities` (two-image proxy). The relay can take up to 90
seconds to notice a page has gone before the hold starts, and output pauses
while the page is away. The SSH server's `ClientAliveInterval` can end a held
session sooner, and a relay restart loses all sessions. Use `tmux` on the SSH
host for work that must survive. Budget about 896 KiB of RAM per attached
session (256 sessions is about 224 MiB).

## Security model

- **The relay cannot read your session.** SSH runs end to end between the
  browser and the target; the relay sees ciphertext plus the target host and
  port.
- **Host keys are verified in the browser.** Accepted keys are stored in
  IndexedDB, and a later change must be confirmed.
- **Typed passwords stay in memory** for the life of the connection and are
  never stored or sent to any origin server.
- **Private keys stay on your device.** OpenSSH Ed25519, ECDSA, and RSA,
  unencrypted PKCS#8 PEM, and legacy RSA or EC PEM keys are supported. OpenSSH
  and legacy PEM keys may have a passphrase; encrypted PKCS#8 is not supported.
  Keys are used for one connection, never saved or sent to the relay.
- **Saved passwords are encrypted on your device** and never handed to the
  page. See [Address book](#address-book).
- **Anyone who can reach your relay can dial your allowlisted hosts.** Keep
  `ALLOWED_HOSTS` tight and put the relay behind access control if it faces
  the internet.
- **Not independently audited.** Treat it accordingly.

## Address book

Saving hosts is optional and off until you set a master password. Without one,
localssh stores no credentials.

Each entry has a nickname plus the host, and optionally the username and
password. A complete entry connects in one tap; a partial one fills the form.
Entries can be edited or deleted, the vault can be locked at any time, and the
master password can be changed.

**How it is protected.** The master password is stretched with Argon2id and the
vault sealed with XChaCha20-Poly1305, both inside the WebAssembly engine
(WebCrypto is unavailable over plain HTTP, which is how LAN deployments are
often reached). The derived key and saved passwords never leave the engine:
connecting passes a reference, and the engine supplies the password. The vault
is one encrypted blob in `localStorage`, so nicknames, hosts, and usernames are
hidden too. IndexedDB serialises writes across tabs; a stale save locks the
vault and asks you to reload. An unlock lasts one page load.

The strength meter is guidance only and never blocks a password. It follows
the NIST SP 800-63B-4 view that length matters most and composition rules do
not help; it is not a compliance claim.

**What it does not protect you from:**

- **No recovery.** Forget the master password and the saved hosts are gone;
  delete the vault (by typing a confirmation phrase) and start again.
- **A saved password is only as strong as the master password.** Argon2id makes
  guessing expensive, not impossible.
- **Anyone with the device and the master password has the credentials.**
- **A shared browser profile means a shared vault.** Do not create a vault in a
  browser other people use.

## Phones and tablets

The terminal runs edge to edge, follows the on-screen keyboard, and reports its
size to the remote PTY. Below 1024px wide, Files, Disconnect, Clipboard,
Settings, Help, and About sit under one **Actions** button. Gestures are
described in the [user guide](docs/USER-GUIDE.md#touch-and-clipboard).

**Home Screen app.** "Add to Home Screen" on iPhone or iPad gives a full-screen
window. Its storage is separate from Safari's, so set up saved hosts and known
hosts in one or the other.

### Key bar

Touch devices get a key bar above the on-screen keyboard. Keyboard (show or
hide the on-screen keyboard) is always first; the rest slide sideways, with an
edge fade where more keys continue. **Settings**, **Edit key bar** reorders,
adds, removes, or resets keys.

| Keys | Notes |
| ---- | ----- |
| `ctrl`, `alt` | Sticky: one tap for the next key, two to lock, three to release. `ctrl` then `r` is reverse search. |
| `esc`, `tab`, `⇧tab`, `⏎`, `bksp` | Escape, Tab, Shift Tab, Enter, Backspace. |
| `↑`, `↓`, `←`, `→`, `home`, `end` | Sent in the terminal's current encoding, so they work in `vim` and `less`. |
| `^C`, `^D`, `^Z` | Interrupt, end of input, suspend. |
| `\|`, `/`, `~`, `-` | Punctuation hidden behind Shift on a phone keyboard. |
| `A-`, `A+` | Text smaller and larger, 8 to 32 px. |

### Clipboard

Select terminal text with a double-tap or long press and use the device's Copy
action. Tap the prompt to Paste. The **Clipboard** menu (in the toolbar, or
under **Actions** on small screens) copies and pastes without a hardware
keyboard. On iPhone and iPad, select text before opening it.

<img src="screenshot-clipboard.png" width="320" alt="Phone Actions menu with Clipboard open, Copy selection enabled, the Paste here field, and both paste buttons">

| Control | Action |
| --- | --- |
| Copy selection | Copies the selected text. If the browser blocks it, select the text shown and use your device's Copy. |
| Paste here | Use your device's Paste in this field to send clipboard text immediately. |
| Paste from clipboard | Reads and sends the system clipboard. If blocked, use **Paste here**. |
| Paste text | Sends text typed into the field. |

Single-line pastes at a prompt go in like typing. Multiline pastes use the
terminal's bracketed paste mode. Review commands before pressing Enter.

## Versioning and releases

Versions are calendar dates, `YYYY.MM.DD`, with `.N` for same-day releases. The
`VERSION` file is the only place the version lives; the About panel shows the
running version.

Changing `VERSION` on `main` runs the [Release workflow](.github/workflows/release.yml):
it runs every check, publishes multi-platform frontend, relay, and combined
images to GitHub Container Registry, and creates the matching GitHub release.
`latest` is promoted only after all versioned images are built and attested.
The [Quality workflow](.github/workflows/quality.yml) runs on pull requests and
pushes to `main`.

## Development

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

## Credits

### Libraries

| Project | Used for | Licence |
| ------- | -------- | ------- |
| [xterm.js](https://github.com/xtermjs/xterm.js) (`@xterm/xterm`, `@xterm/addon-fit`) | Terminal emulator and sizing | MIT |
| [golang.org/x/crypto](https://pkg.go.dev/golang.org/x/crypto) | SSH client, and Argon2id and XChaCha20-Poly1305 for the address book | BSD-3-Clause |
| [pkg/sftp](https://github.com/pkg/sftp) | SFTP client for the Files panel | BSD-2-Clause |
| [Go](https://go.dev) and its `syscall/js` WebAssembly support | The engine and its browser bridge | BSD-3-Clause |
| [React](https://react.dev) | UI | MIT |
| [idb](https://github.com/jakearchibald/idb) | IndexedDB wrapper for known hosts, the address book, and downloads | ISC |
| [ws](https://github.com/websockets/ws) | WebSocket server in the relay | MIT |

### Fonts

Bundled through [Fontsource](https://fontsource.org).

| Font | Designer | Licence |
| ---- | -------- | ------- |
| [Fira Code](https://github.com/tonsky/FiraCode) | Nikita Prokopov, from Fira Mono by Erik Spiekermann and Carrois Apostrophe | SIL OFL 1.1 |
| [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | JetBrains | SIL OFL 1.1 |
| [Cascadia Code](https://github.com/microsoft/cascadia-code) | Microsoft | SIL OFL 1.1 |
| [IBM Plex Mono and IBM Plex Sans](https://github.com/IBM/plex) | Mike Abbink and Bold Monday for IBM | SIL OFL 1.1 |
| [Source Code Pro](https://github.com/adobe-fonts/source-code-pro) | Paul D. Hunt for Adobe | SIL OFL 1.1 |

### Colour schemes

Terminal palettes reproduce the published colours of their upstream projects:
[Solarized](https://ethanschoonover.com/solarized/) (Ethan Schoonover, MIT),
[Dracula](https://draculatheme.com) (Zeno Rocha, MIT),
[Nord](https://www.nordtheme.com) (Arctic Ice Studio, MIT),
[Gruvbox](https://github.com/morhetz/gruvbox) (Pavel Pertsev, MIT),
[One Dark](https://github.com/atom/atom) (Atom, MIT),
[Monokai](https://monokai.pro) (Wimer Hazenberg),
[Catppuccin](https://github.com/catppuccin/catppuccin) (MIT), and
[Tokyo Night](https://github.com/enkia/tokyo-night-vscode-theme) (MIT).

### Icons

Interface icons are [Lucide](https://lucide.dev) (ISC), bundled from
`lucide-react` at build time; the page makes no runtime icon requests. The
GitHub mark in the About panel is a trademark of GitHub, Inc., used to link to
the repository.

## Licence

[MIT](LICENSE)
