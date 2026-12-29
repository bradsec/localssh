# Docker deployment

See [Install with Docker](../README.md#install-with-docker) for the single-container command.

## Docker Compose

To use Compose instead, from a checkout:

```bash
git clone https://github.com/bradsec/localssh.git
cd localssh
docker compose -f compose.all-in-one.yaml up -d   # combined image
docker compose up -d                              # or: separate frontend and relay images
```

The [two-image Compose file](../compose.yaml) runs the frontend and relay as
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
