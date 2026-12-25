# vesktop-custom-plugins

Personal Vencord userplugins for Vesktop. Plugins are loaded via a NixOS flake configuration.

## Plugins

- **bypass-dnd** — Show desktop notifications even when Discord status is "Do Not Disturb"
- **favorite-gifs** — Save the favourite GIFs' URLs to `~/.cache/phone-stickers/favourites`, one per line, for the phone's WhatsApp sticker packs
- **headset-mute** — Mirror the headset's hardware mic mute button into Discord's self mute, from the state a flake daemon writes to `$XDG_RUNTIME_DIR/headset-mute/state`
- **markdown-preview** — Add a preview toggle to file attachments. Render .md and .mdx file attachments as inline GFM previews, and .html ones in a sandboxed frame with scripts blocked. Raw HTML inside Markdown is shown as text
- **notch-voice** — Publish voice call and speaking state to `~/.local/state/quickshell/discord.json` for the notch shell's bare mode bar
- **phone-deafen** — Deafen in a voice call while a phone call is taken on this computer, and undo it afterwards, from the state a flake service writes to `$XDG_RUNTIME_DIR/phone-call/state`
- **vim-nav** — Vim keys outside the message box: `j`/`k`/`d`/`u`/`gg`/`G` scroll, `J`/`K` next/previous channel, `H`/`L` previous/next server, `i` focuses the message box (`Esc` leaves it), `f` shows numbered hints on everything clickable
- **window-title** — Set the window title to the current server's name, or the friend's name in a DM
