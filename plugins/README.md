# Plugins for editing programs

Each folder is one add-on with its **own version** (`package.json`) and changelog. The desktop app
carries the latest of each, installs it into the program's own add-on folder, updates it when a
newer one comes with the app, and can turn it off (Settings › Sessions › Editing programs).

| Folder | Program | What it is | Installed to |
|---|---|---|---|
| `resolve/` | DaVinci Resolve (free and Studio) | Lua script: Workspace › Scripts › Shooty | `…/Fusion/Scripts/Utility/Shooty.lua` |
| `lightroom/` | Lightroom Classic | Plugin: Library › Plug-in Extras | `…/Adobe/Lightroom/Modules/Shooty.lrplugin` |
| `shared/` | both | the JSON reader they share | built into each at install |

They read the session Shooty hands over on its last screen ("Send to…"), a `shooty-edit` JSON file
in Shooty's data folder (`Editors/session.json`).

## Branches

Each add-on has its own branch for its work, so its history stays apart:

| Branch | For |
|---|---|
| `plugin/resolve` | the DaVinci Resolve script |
| `plugin/lightroom` | the Lightroom Classic plugin |

Work on an add-on happens on its branch and is merged into the main branch when it's ready
(the app ships what the main branch has). Its versions are tagged `plugin-<name>-v<version>`.

## Changing one

1. Edit it here; run `pnpm --filter @shooty/desktop test` (with `lua5.1` installed, the tests run
   each add-on against a pretend API: `mock-api.lua`, `mock-sdk.lua`).
2. Raise its `version` in `package.json` and add a line to its `CHANGELOG.md`.
3. Tag it on release: `plugin-resolve-v0.2.0`, `plugin-lightroom-v0.2.0`.

Shooty compares the installed version with the one it carries and offers **Update** (or does it
by itself, see Settings).
