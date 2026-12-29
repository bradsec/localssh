# localssh

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img src="screenshot1.png" alt="The localssh connection form with password and private key options beside the Saved hosts panel">
</picture>

[Light mode](screenshot1.png) · [Dark mode](screenshot-dark.png) · [Phone clipboard menu](screenshot-clipboard.png)

An SSH client that runs in the browser. The SSH engine is compiled to
WebAssembly and runs in the page, so the handshake, authentication, and
host-key verification all happen on your device.

Browsers cannot open raw TCP sockets, so a small relay forwards bytes between
the page and the SSH server. It only ever sees the encrypted SSH stream: it
never sees your password, and it cannot impersonate a server without failing
the host-key check in the browser.

## Features

- **Browser-native SSH.** Password or private-key login, host-key checks, and terminal I/O stay between the browser and the SSH server.
- **Known-host verification.** First connections show the SHA-256 fingerprint; a changed key produces a separate warning before anything continues.
- **Encrypted saved hosts.** The optional [address book](#address-book) is encrypted under a master password before it reaches browser storage.
- **Multiple terminals.** Each tab has its own SSH session, and sessions can survive a short trip away from the page.
- **SFTP files.** Browse, filter, upload, and download from a side panel next to the terminal.
- **Configurable terminal.** Fonts, size, line height, colour schemes, and per-host overrides. The interface follows your device's light or dark mode.
- **Phone and tablet ready.** A [touch key bar](docs/USER-GUIDE.md#key-bar), sticky Ctrl and Alt, gestures, a [clipboard menu](docs/USER-GUIDE.md#clipboard), and 44px touch targets.
- **Self-hosted.** One Docker container serves the page and relay. Allowlists and limits constrain which hosts, ports, and how many sessions the relay accepts.
- **No accounts.** No application login or credential server. Typed passwords are never stored.

## Requirements

You need Docker, a browser with WebAssembly support and an SSH server reachable from the Docker host.

## Install with Docker

The combined image serves the page and `/relay` on one port. This binds to
the Docker host's loopback address only:

```bash
docker run -d --name localssh -p 127.0.0.1:9080:80 ghcr.io/bradsec/localssh:latest
```

For [Docker Compose](docs/DEPLOYMENT.md#docker-compose), [updates](docs/DEPLOYMENT.md#update),
[removal](docs/DEPLOYMENT.md#stop-or-remove) and [configuration](docs/DEPLOYMENT.md#configuration),
see the deployment guide. Recreating a container disconnects its SSH sessions.

## Quick start

1. Open <http://localhost:9080>. Enter your SSH server’s hostname, port (usually `22`) and username.
2. Choose **Password** or **Private key**, provide your credentials and select **Connect to server**.
3. Compare the fingerprint with one from the server console or administrator.
   Select **Trust and connect** only if they match. A terminal opens after login.
   If the key changes later, verify it again before accepting the replacement.

## Usage

The [user guide](docs/USER-GUIDE.md) covers everyday use: connecting, saved
hosts, terminals, files, touch controls, and the clipboard. The same topics are
in the app under **Help**.

Review pasted commands before pressing Enter. A relay restart loses all sessions.
Use `tmux` on the SSH host for work that must survive. At the session limit,
the relay evicts the oldest detached session first.

## Access from a local network

Use trusted HTTPS for LAN access. Plain HTTP on a LAN can be modified in
transit before the SSH engine runs, and browsers restrict the
[Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API)
outside a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).
`http://localhost` counts as secure; a LAN address does not.

Follow the [LAN setup](docs/DEPLOYMENT.md#access-from-a-local-network) and
[HTTPS instructions](docs/DEPLOYMENT.md#https). With `ALLOWED_ORIGINS=*`, any page
can reach the relay. Never combine it with `ALLOWED_HOSTS=*`. Restrict outbound
traffic and use IPs or DNS you control. Never share a local CA’s private key.

> [!WARNING]
> Do not expose this service directly to the internet. The relay has no user
> authentication, so anyone who can reach it can connect to `ALLOWED_HOSTS`.
> Put an internet-facing deployment behind an authenticated HTTPS reverse
> proxy.

For a custom domain with the combined image’s default origin check, set [PUBLIC_HOSTS](docs/DEPLOYMENT.md#configuration) to guard against DNS rebinding.

## Security model

- **The relay cannot read your session.** SSH runs end to end between the browser and the target; the relay sees ciphertext plus the target host and port.
- **Host keys are verified in the browser.** Accepted keys are stored in IndexedDB, and a later change must be confirmed.
- **Typed passwords stay in memory** for the life of the connection and are never stored or sent to any origin server.
- **Private keys stay on your device.** OpenSSH Ed25519, ECDSA, and RSA, unencrypted PKCS#8 PEM, and legacy RSA or EC PEM keys are supported. OpenSSH and legacy PEM keys may have a passphrase; encrypted PKCS#8 is not supported. Keys are used for one connection, never saved or sent to the relay.
- **Saved passwords are encrypted on your device** and never handed to the page. See [Address book](#address-book).
- **Anyone who can reach your relay can dial your allowlisted hosts.** Keep `ALLOWED_HOSTS` tight and put the relay behind access control if it faces the internet.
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

## Development

See [Development](docs/DEVELOPMENT.md) for build and test commands, local servers,
and [versioning and releases](docs/DEVELOPMENT.md#versioning-and-releases).

## Support

If you find this useful, please consider starring the repository. It helps others discover the project. You can also show your support for the development of this project through [Ko-fi](https://ko-fi.com/bradsec).

[Report a problem](https://github.com/bradsec/localssh/issues).

## Credits and acknowledgements

### Libraries and runtime software

| Project and authors | Used for | Licence |
| ------- | -------- | ------- |
| [xterm.js](https://github.com/xtermjs/xterm.js) (`@xterm/xterm`, `@xterm/addon-fit`), xterm.js authors | Terminal emulator and sizing | MIT |
| [golang.org/x/crypto](https://pkg.go.dev/golang.org/x/crypto), Go Authors | SSH client, and Argon2id and XChaCha20-Poly1305 for the address book | BSD-3-Clause |
| [pkg/sftp](https://github.com/pkg/sftp), Dave Cheney and contributors | SFTP client for the Files panel | [BSD-2-Clause](https://github.com/pkg/sftp/blob/v1.13.13/LICENSE) |
| [Go](https://go.dev) (`syscall/js` and `wasm_exec.js`), Go Authors | The engine and its browser bridge | BSD-3-Clause |
| [React](https://react.dev) and React DOM (`react-dom`), React team | UI | MIT |
| [idb](https://github.com/jakearchibald/idb), Jake Archibald | IndexedDB wrapper for known hosts, the address book, and downloads | ISC |
| [ws](https://github.com/websockets/ws), Einar Otto Stangvik and contributors | WebSocket server in the relay | MIT |
| [Node.js](https://github.com/nodejs/node/blob/main/LICENSE), Node.js contributors | Relay runtime | MIT with separate notices for bundled components |
| [nginx](https://github.com/nginx/nginx/blob/master/LICENSE), Igor Sysoev and Nginx, Inc. | Web server and relay proxy in the separate frontend image | BSD-2-Clause |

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
[Monokai](https://monokai.pro) (Wimer Hazenberg, palette licence unverified),
[Catppuccin](https://github.com/catppuccin/catppuccin) (Catppuccin team, MIT), and
[Tokyo Night](https://github.com/enkia/tokyo-night-vscode-theme) (enkia, MIT).

### Icons

[Lucide](https://lucide.dev) by Eric Fennis and contributors supplies the interface icons
through `lucide-react` at build time. The page makes no runtime icon requests.
[Lucide’s licence](https://github.com/lucide-icons/lucide/blob/main/LICENSE) covers
Lucide icons (ISC) and icons derived from [Feather](https://github.com/feathericons/feather)
by Cole Bemis (MIT).

The About panel links to the repository using the [GitHub mark](https://github.com/logos),
a trademark of GitHub, Inc.

## Licence

[MIT](LICENSE)
