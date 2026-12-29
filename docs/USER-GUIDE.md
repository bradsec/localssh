# User guide

The app's **Help** button opens these topics in a searchable dialog. Help also
works before connecting.

## Connect and verify

1. Enter a server hostname or IP address, SSH port, and username.
2. Choose **Password** or **Private key**. For a key, select a file or paste it;
   enter its passphrase if needed. The key input limit is 64 KiB.
3. Select **Connect to server**. On first use, compare the SHA-256 host-key
   fingerprint with one obtained from the administrator or server console.
   Select **Trust and connect** only when it matches.
4. If the host key later changes, verify the new fingerprint through a trusted
   route before selecting **Replace key and connect**.

OpenSSH Ed25519, ECDSA, and RSA keys, unencrypted PKCS#8 PEM, and legacy RSA
or EC PEM keys are supported. OpenSSH and legacy PEM keys may use a passphrase.
Encrypted PKCS#8 PEM is unsupported. A selected key and passphrase are used for
that connection only and are not saved in the address book.
Login, key passphrase, and key paste fields do not auto-capitalise or autocorrect.
The same applies to master passwords and saved host identifiers.

## Saved hosts

1. Create an address book with a master password.
2. Select **Save current host** and choose whether to save the host, username,
   or password.
3. Unlock the address book once per page load to reuse saved entries.

The address book is encrypted in this browser profile. There is no master
password recovery. If you forget it, delete the address book and start again.

## Terminals and files

Select **New terminal** to connect without closing open shells. On a phone,
select the target to open **Open terminals** and switch shells; on desktop,
select a tab. Closing a terminal disconnects only that shell. A dropped tab
shows an unplugged icon and **Disconnected**. Ctrl+Alt+Shift+Left and
Ctrl+Alt+Shift+Right switch tabs with a hardware keyboard.

In **Settings**, choose **Off**, **2 min** (default), **5 min**, **10 min**,
**15 min**, **1 hour**, or **Until I disconnect** for new terminals. The relay
may cap the time; Settings shows its limit. When you switch apps or lock your
phone, a supported relay holds the SSH session for the chosen time. While it
is held, anyone using this browser can use its terminal without signing in.
Choose a shorter time on a shared device. Off or a relay without resume closes
the session when the connection drops. Open terminals keep their original time.

On return, **Resuming** means localssh is restoring the same session. If it
ends, the recovery row names the cause and offers **Reconnect** and **Close
terminal**. Scroll to older output before copying it. One-tap Reconnect uses
credentials only when stored in an unlocked vault. Otherwise, the connect form
opens with host, port, and user filled. A marker separates old output from the
new connection. Reloading starts a new page and needs a new login. Use `tmux`
or `screen` for work that must continue when a session ends.

Select **Files** in a connected tab to browse that server over SFTP. Below 1024px
wide, Files, Disconnect, and Clipboard are under **Actions** in the toolbar.
Swipe up inside **Actions** to see more controls. Tap **Clipboard** or
**About** to switch sections.
Use a breadcrumb to open an earlier folder, **Up** to open its parent, or
**Go to path** to enter a **Remote path**. Use **Refresh** to reload the folder.
Select a column heading to sort by name, size, modified time, or permissions;
folders stay first. Select a row with one click or Enter, and open a folder
with a double-click or Enter. Arrow keys move the selection; Home and End jump
to the first and last item, and Page Up and Page Down move a screen at a time.
Backspace or Alt+Up opens the parent. Below 720px, the list shows name and size only.

Type in **Filter files** to show only names that contain the text, ignoring
case. The count beside the filter, for example `12 of 2,000 items`, updates as
you type. Clear the filter to see the whole folder again with the same item
selected. Filtering resets when you open another folder. The breadcrumbs,
toolbar, filter, and column headings stay put; only the list scrolls. Rows are
32px with a mouse or trackpad and 44px on touch screens, so a long folder
shows more items at once on desktop.

Choose **Upload** or drop a local file onto Files. localssh asks before
replacing an existing name. Choose the download action on a remote file to save
it. **Cancel** stops the current transfer; **Close files** leaves the terminal
connected and asks first when a transfer is running. On desktop, **Expand**
gives Files the full session area without ending the terminal session. Each
tab keeps its own expanded state until that tab closes.

Uploads stage to a hidden `.localssh-upload-*` file first. A replacement keeps
the old file's permissions but not its owner or access lists, and a link at
that name is replaced, not followed. On a server without
`posix-rename@openssh.com`, a failed replacement can remove the old file; the
error names the staged copy to recover. A stage file left by a lost connection
is removed the next time its folder is listed after 24 hours. Control and
text-direction characters in remote names display as `<U+XXXX>`.

Transfer results and other short outcomes appear near the top of the screen.
Hover or focus a notification to pause its timer, or choose **Dismiss** to
close it. A folder with more than 10,000 entries keeps a notice above the
list; Files shows the first 10,000.

Downloads use browser file storage when available. The fallback without that
storage has a 16 MiB limit. On iPhone or iPad, use the browser's download,
Share, or Save to Files action. **Save download** remains available for 10
minutes, or until the next transfer, closing Files, or leaving the page.
Downloads pause while localssh is in the background and continue when the
session resumes. Keep localssh open until one finishes. If the session expires,
sign in to the same host and choose **Resume download** to continue from saved
bytes. If the file changed on the server or partial data is missing, choose
**Retry** to start over. If iOS closes the page, partial data may be lost.

## Touch and clipboard

The touch key bar starts with Keyboard, then a row of keys you can slide left
and right; a fade at the edge shows there are more. Tap Ctrl or Alt once for
the next key, twice to lock it, and a third time to turn it off. The bar
includes Shift Tab and Text smaller/Text larger. **Settings**, **Edit key bar**
lets you reorder, add, remove, or reset keys. Keyboard stays fixed. On a
phone, drag vertically with one finger to scroll output; horizontal drags and
prompt flicks send no shell keys. On a tablet, swipe right
for Tab and left for Esc, flick up or down for history, and drag with two
fingers to scroll; these stand down while text is selected. Double-tap or long
press terminal text, drag the native handles, then use Copy. Tap the prompt for
Paste with the on-screen keyboard shown or hidden. Backspace, typing, or pasting
over a selection edits text you typed or pasted on the current command line,
including wrapped text. After Tab completion, history, or arrow keys on that
line, use Backspace, Option+Backspace, or Ctrl+U. Selected output, a right
prompt, or a completion listing is never deleted; typing or Enter over it drops
the selection and goes to the prompt. Pasting clears the touch selection.
Scroll to older output before copying it. Android Chrome uses its native selection
gestures and action bar. The key bar backspace key is labelled `bksp`. On iPad,
hardware keyboard shell keys work while the terminal has focus.

Use **Settings** to change font, size, line height, and color scheme. Line
height defaults to 1.15 and ranges from 1.00 to 2.00 in 0.05 steps. Changes
apply to open terminals. With an unlocked vault, choose **This host** under
**Apply to** to keep a saved host's terminal settings in the vault. In short
phone landscape with the keyboard open, the target, key row and Actions share a
top row.

Select text before opening **Clipboard**. Copy keeps spaces and line breaks
and joins rows that wrapped at the edge of the terminal. After a menu paste,
focus returns to the terminal. At a prompt, a single line of printable text
appears like typed input with the cursor at the end. Multiline pastes keep
their line breaks. The cursor follows the last character, or starts a new
line if the pasted text ends in a newline. Review commands before pressing
Enter.

See the [phone clipboard menu](#clipboard) for the available actions. If the
browser blocks clipboard access, use the text field and the device's Copy or
Paste action. Browsers restrict the Clipboard API on LAN HTTP. Use trusted
HTTPS for LAN access; [LAN setup](DEPLOYMENT.md#access-from-a-local-network)
explains why.

## Phones and tablets

The terminal runs edge to edge, follows the on-screen keyboard, and reports its
size to the remote PTY. Below 1024px wide, Files, Disconnect, Clipboard,
Settings, Help, and About sit under one **Actions** button. Gestures are
described in the [user guide](#touch-and-clipboard).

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

<img src="../screenshot-clipboard.png" width="320" alt="Phone Actions menu with Clipboard open, Copy selection enabled, the Paste here field, and both paste buttons">

| Control | Action |
| --- | --- |
| Copy selection | Copies the selected text. If the browser blocks it, select the text shown and use your device's Copy. |
| Paste here | Use your device's Paste in this field to send clipboard text immediately. |
| Paste from clipboard | Reads and sends the system clipboard. If blocked, use **Paste here**. |
| Paste text | Sends text typed into the field. |

Single-line pastes at a prompt go in like typing. Multiline pastes use the
terminal's bracketed paste mode. Review commands before pressing Enter.

## Connection problems and privacy

If a connection fails, check the host, port, username, and authentication
method. Check the relay log for a refused origin, target host, port, or session
limit. If a connected terminal stops after a network loss, reconnect when the
network returns. Use **Help** in the app for the error's matching topic and
technical details.

For the combined image under your own domain, set `PUBLIC_HOSTS` to the page
hostname. The default same-origin check limits accepted page hosts because
matching Origin and Host alone permits DNS rebinding.

The SSH engine runs in the browser. The relay forwards encrypted SSH bytes;
the target host and port are visible to it. The SSH server receives credentials
through SSH. localssh has no application account or credential server. The
service has not been independently audited. See the [security model](../README.md#security-model)
and [self-hosting setup](../README.md#install-with-docker).
