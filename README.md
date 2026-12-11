# Reins AI GNOME extension

Lets [Reins AI](https://reins.sanoriva.com), the desktop app, see and use the windows of the apps you allow in it,
when you ask it to, on GNOME with Wayland. Wayland does not let apps control other windows, so Reins AI asks GNOME
Shell through this extension.

## Install

Reins AI installs it for you from [extensions.gnome.org](https://extensions.gnome.org) when you turn system control
on: GNOME asks you to confirm, and keeps it up to date from then on. Works with GNOME 45 to 51.

## What it does

It offers one object on the session bus (`/com/sanoriva/Reins/Desktop`, interface `com.sanoriva.Reins.Desktop1`)
to list, focus and arrange windows, take a picture of the screen, and move the pointer, click, scroll and type.

It only obeys Reins AI running on this computer. The caller has to show the key Reins AI keeps in
`~/.reins/desktop-key`. The connection that shows it becomes the owner while it stays connected, and every call from
any other connection is refused.

## Code

| Folder | What is in it |
| --- | --- |
| `reins@sanoriva.com` | The code every GNOME version shares: `extension.js`, `service.js` (the bus), `owner.js` (who it obeys), `windows.js`, `hands.js` (pointer and keyboard), `pictures.js` |
| `generations/gnome-45` | `metadata.json` and `maximize.js` for GNOME 45 to 48 |
| `generations/gnome-49` | `metadata.json` and `maximize.js` for GNOME 49 to 51 |

Each upload to extensions.gnome.org is the common code with one generation's files on top of it.

## Problems

Open an [issue](https://github.com/sanoriva/reins-gnome-extension/issues) and include your GNOME version
(`gnome-shell --version`).
