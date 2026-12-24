# Project Icons

**Find your project before you read its name.** Project Icons gives every project in [Paseo](https://paseo.sh) an icon in the style of an iOS app: an emoji that fits the project, on a warm autumn colour of its own.

![The list of projects with their icons and suggestions](assets/projects.png)

- **Suggestions that make sense.** `payroll-2026` gets a banknote, `recipe-box` a pan, `결혼식-준비` a ring. They come from the names, the README title and the languages of a project, in English and Korean, and are worked out on your own machine.
- **Colours you can tell apart.** 32 autumn colours close to gruvbox. The plugin picks those that make the emoji easy to see and that differ from your other projects, most of all from the next ones in the sidebar.
- **All projects in one click,** and one click to undo it.
- **All your hosts on one page.** See and change the icons of every host where the plugin is installed.
- **Make it yours.** Search all emoji in English or Korean, and pick a colour from the palette or your own, with a preview at the size of the sidebar.
- **Your icons are safe.** A logo of the project or a picture you chose is never replaced unless you say so for that project.
- **Everywhere in Paseo.** The icons are ordinary project icons, so the sidebar, phones and other plugins show them too.

![Choosing an emoji and a background](assets/editor.png)

The emoji are those of your system. The pictures here show Noto Emoji; a Mac draws Apple's.

Everything it does, and its limits: [OVERVIEW.md](OVERVIEW.md).

## Install

Needs Paseo 0.22.4 or later.

```bash
paseo plugin install github:letmypeoplegosurfing/paseo-project-icons
```

Then open the plugin under Settings > Plugins and press Open. If your app has several hosts, install it on each host whose icons you want to change.

Plugins are trusted code: the server part runs without a sandbox on the machine of the Paseo daemon. This one changes icons over Paseo's local connection, see [OVERVIEW.md](OVERVIEW.md#how-icons-are-changed).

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
