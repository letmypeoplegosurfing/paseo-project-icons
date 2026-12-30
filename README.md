# Auto Project Icons

**Your projects get their icons automatically.** Auto Project Icons picks an emoji that fits and a warm autumn colour for every project in [Paseo](https://paseo.sh), so you find it before you read its name.

![The list of projects with their icons and suggestions](assets/projects.png)

- **One click for all.** `payroll-2026` gets a banknote, `recipe-box` a pan, `결혼식-준비` a ring. One more click undoes it.
- **New projects by themselves.** Turn on one setting, and each project that you add gets its icon a few seconds later (with a Mac as the host).
- **Easy to tell apart.** 32 colours close to gruvbox, chosen so that the emoji stands out and neighbours in the sidebar differ.
- **Make it yours.** Any emoji, any colour, with a preview at the size of the sidebar.
- **All your hosts on one page.** Change icons wherever the plugin is installed.
- **Your logos are safe.** A logo or a picture you chose is replaced only if you say so for that project.

![Choosing an emoji and a background](assets/editor.png)

The emoji are those of your system. The pictures here show Noto Emoji; a Mac draws Apple's.

Every feature and limit: [Project Icons in detail](docs/DETAILS.md).

## Install

Needs Paseo 0.22.4 or later.

```bash
paseo plugin install letmypeoplegosurfing/project-icons
```

Then open the plugin under Settings > Plugins and press Open. If your app has several hosts, install it on each host whose icons you want to change.

Plugins are trusted code: the server part runs without a sandbox on the machine of the Paseo daemon. This one changes icons over Paseo's local connection, see [the details](docs/DETAILS.md#how-icons-are-changed).

## Develop

```bash
git clone https://github.com/letmypeoplegosurfing/paseo-project-icons
cd paseo-project-icons
npm install
npm run typecheck
paseo plugin install "$PWD"
```

Run `paseo plugin reload paseo-project-icons` after a change. `npm run emoji` makes `server/emoji.json` again. That needs Node 22.18 or later and a Mac, because it measures the colours of Apple's emoji.

## Credits

- The names and search words of the emoji come from [Emojibase](https://emojibase.dev) (MIT, © Miles Johnson), which takes them from Unicode CLDR. See [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
- The palette is inspired by [gruvbox](https://github.com/morhetz/gruvbox) by Pavel Pertsev.
- The plugin contains no emoji pictures. For each emoji it has up to five average colours, measured on Apple's emoji. No picture can be made from them.
