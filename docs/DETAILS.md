# Project Icons in detail

Project Icons gives projects an icon like an iOS app: an emoji on a coloured background with a slight gradient.

## Use

Open it with the Open button on the plugin's settings page, or search for "project icons" in the Command Center. Paseo lists actions of plugins there only while a workspace or a page of the host is open.

- The list shows the projects of all hosts of the app, each with its current icon and a suggestion. "Apply" sets the suggestion.
- "Apply to … projects without an icon" does so for all projects that show only Paseo's coloured letter. Projects with a logo of their own or a picture that somebody chose are left out. "Undo … changes" takes it back.
- "New colours for … icons" picks new backgrounds for all icons made with this plugin and keeps their emoji. "Undo … changes" takes it back. Nothing else changes the colour of an icon by itself.
- Select a project to choose another emoji or background, or to see the icon at the size of the sidebar.
- "Undo" brings back the icon from before, up to five steps. It is offered only as long as nobody changed the icon elsewhere since.
- "Use automatic icon" goes back to what Paseo picks: the logo it finds in the project, or the letter.

## Suggestions

Suggestions are made on the host without a network connection. They use the name of the project, the name of its folder, the title of the README (or its first line), the description and keywords in `package.json`, `Cargo.toml` or `pyproject.toml`, and the kinds of files in the project folder. The plugin knows about 120 subjects by their English and Korean words. Names in other languages work only if they contain such words. If nothing fits, it suggests a neutral emoji and says so.

A suggestion stays the same until one of these texts changes, or until another project gets the same colour while others are free. Different projects get different emoji as far as possible.

## Colours

The palette has 32 warm colours: eight hues in four shades each. Each background has a slight gradient. You can also enter a colour of your own.

Suggestions follow these rules, in this order:

1. The emoji stands out from the background. The plugin compares the background with the main colours of the emoji, above all along its outline. Each of the 1,870 emoji has at least one suitable colour.
2. The background differs from those of the other projects on all hosts, most of all from the next ones in the sidebar. With more than about 25 projects, colours start to repeat. Repeated colours are kept apart.
3. The colour suits the subject.

In the editor, "Easy to see" shows the best colours for the emoji, and a dot marks colours that other projects use. You may still choose any colour. If the emoji is hard to see, the editor offers clearer ones.

The colours of the emoji were measured on Apple's. On other systems, the emoji and so the contrast can differ a little.

Paseo does not tell plugins the order of the sidebar. The plugin assumes that projects are sorted by host and name.

## Suggestions from an AI model

This is optional and starts only when you press "Ask". It uses your quota with the provider you choose. For each project, the model gets the texts listed above without the keywords, and no other content of your files. For this, the app starts an agent of Paseo in an empty workspace that no list shows, tells it to use no tools, and archives it afterwards. Closing the dialog stops it. The answer only changes suggestions, never icons.

## New projects

"Icons for new projects" on the settings page is off at first. When it is on, a project that is added gets its suggestion after a few seconds, unless it has a logo. Projects that existed before you switched it on are not touched. Without an open app, this happens as soon as the project gets a workspace. The setting applies to one host, and the colour then differs only from the icons on that host.

## Several hosts

The page shows the projects of all hosts that are set up in the app.

- **Plugin installed there:** everything works, also for several hosts at once.
- **Plugin missing, or a version that does not fit:** the projects are shown with their icons, but cannot be changed. Paseo gives a plugin no way to set icons on a host where it is not installed. Add or update it in the settings of that host.
- **Not connected:** the host is listed, and its projects appear when the connection is back.

For this, the installations of the plugin share their calls inside the app. The plugin opens no connections to other hosts and reads no stored host credentials. A host learns only the background colours that projects on other hosts have, not their names.

## Hosts and devices

| Host | Desktop app and browser | Phone app |
| --- | --- | --- |
| macOS | everything | everything |
| Linux, Windows | everything except icons for new projects | looking and asking AI; not applying |

A Mac draws the icons itself with its own emoji font. On other hosts the app draws them, with the emoji font of the device it runs on, and phones offer no way to do that. Once set, an icon looks the same on all devices.

The plugin contains no emoji pictures, only up to five average colours for each emoji. The icons it makes stay in your Paseo.

## How icons are changed

Paseo's plugin API can list projects but not set their icons. The server part therefore uses the local connection that Paseo offers to programs of the same user on the same machine, as Paseo's command line and desktop app do: the `ownerEndpoint` in `paseo.pid`. Paseo needs no password there and treats the program as the owner.

- The plugin makes two kinds of calls on it: reading the icon of a project and setting it.
- It asks Paseo to limit the connection to the permissions for viewing and managing workspaces (`workspace.read` and `workspace.manage`).
- The connection is open only while icons are being changed, and only to the daemon that runs the plugin.
- The plugin reads no password or token, and does not log or pass on the address.

## Data

The plugin writes only to `plugin-data/paseo-project-icons` in Paseo's home folder: the suggestions, and the pictures it replaced, for undoing. It writes nothing to project folders. Nothing leaves the machine, except what you send to an AI model.

If you remove the plugin, the icons stay. To get rid of them, use "Use automatic icon" first, or Paseo's project settings later.

Error messages from the host are in English only.
