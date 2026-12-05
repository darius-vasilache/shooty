# Releasing Shooty Desktop

Releases are built by GitHub Actions ([`.github/workflows/release.yml`](../.github/workflows/release.yml)) on real macOS and Windows machines. A tag is all it takes.

## Steps

1. Bump `version` in [`apps/desktop/package.json`](../apps/desktop/package.json) (for example `0.2.0`) and commit.
2. Tag the commit and push the tag:

   ```bash
   git tag v0.2.0
   git push origin v0.2.0
   ```

   A tag with a suffix, like `v0.2.0-beta.1`, becomes a **pre-release**.
3. Wait about 15 minutes. The workflow builds:

   | File | For |
   |---|---|
   | `Shooty-0.2.0-mac-arm64.dmg` | Macs with Apple chips |
   | `Shooty-0.2.0-mac-x64.dmg` | Intel Macs |
   | `Shooty-0.2.0-win-setup.exe` | Windows installer (English / Romanian), x64 and ARM in one |
   | `Shooty-0.2.0-win-setup.exe.blockmap`, `latest.yml` (`alpha.yml` / `beta.yml` for pre-releases) | read by the app's updater, not by people |
   | `SHA256SUMS.txt` | checksums |

4. Open **Releases** on GitHub. You'll find a **draft** with the files attached and download instructions in English and Romanian ([template](../.github/release-notes.md)). Write what changed at the top, then press **Publish release**. Only published releases reach the app's updater: until then, nobody is offered the new version.

## Windows installer notes

- `nsis.warningsAsErrors` is off: NSIS's Romanian language file lacks one string (the title of the "install for me / for everyone" page), and electron-builder would otherwise stop on the warning. That one title shows in English; everything else is Romanian.

## Updates

The app looks for a new version a few seconds after it starts (Settings › Updates can turn that off, or check by hand). It asks GitHub only for the release list; nothing about the user is sent.

- **Windows**: electron-updater reads `latest.yml` from the newest release, downloads the installer in the background (only the changed blocks, thanks to the `.blockmap`), and installs it on restart. Keep the file names as the workflow makes them.
- **macOS**: macOS won't let an app replace itself unless it's signed with a Developer ID, so the app only says a version is out and opens its release page. With a certificate (see below), add a `zip` target to `mac` and let electron-updater install there too.
- Pre-releases (`v0.3.0-beta.1`) are only offered to people already running a pre-release.

## Installer artwork

`apps/desktop/build/installer-sidebar.bmp`, `installer-header.bmp` and `dmg-background.png` (+ `@2x`) are drawn in the app's look by `node apps/desktop/scripts/make-installer-art.cjs` (needs Playwright and Pillow).

The tag must match the version in `package.json`, otherwise the build stops before doing anything.

## Building locally

```bash
pnpm --filter @shooty/desktop dist:mac   # on a Mac → apps/desktop/release/*.dmg
pnpm --filter @shooty/desktop dist:win   # on Windows → apps/desktop/release/*.exe
```

Each platform builds its own installer: a `.dmg` needs macOS, and the Windows build bundles the Windows version of ExifTool.

## Code signing

Right now:

- **macOS**: ad-hoc signed. On first launch, users click **Open Anyway** in *System Settings → Privacy & Security*.
- **Windows**: unsigned. SmartScreen shows "Windows protected your PC" → **More info → Run anyway**.

To remove these warnings:

| | What | Cost |
|---|---|---|
| macOS | Apple Developer Program: *Developer ID Application* certificate + notarization | $99 / year |
| Windows | [SignPath Foundation](https://signpath.org) (free for open-source projects), or Azure Trusted Signing | free / about $10 a month |

Once we have certificates, add them as repository secrets and switch `mac.identity` from `"-"` to the Developer ID (and turn on `hardenedRuntime` and notarization) in the `build` section of `apps/desktop/package.json`. electron-builder reads `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID` from the environment.

## Icon

The icon source is [`apps/desktop/build/icon.svg`](../apps/desktop/build/icon.svg). `icon.png` (1024 px, used for macOS) and `icon.ico` (Windows, edge-to-edge without the macOS margin) are rendered from it.

## Add-ons for editing programs (`plugins/`)

Each add-on (DaVinci Resolve script, Lightroom Classic plugin) has its own version in its
`package.json` and its own `CHANGELOG.md`; see [plugins/README.md](../plugins/README.md).

- They ship inside the app (`resources/plugins`), so a new add-on version reaches people with the
  next app release. On start, Shooty brings installed add-ons up to the version it carries
  (Settings › Sessions › Editing programs › "Keep the add-ons up to date by themselves"), and
  Settings › Updates › Check for updates checks the app and updates the add-ons in one go.
- When an add-on changes: raise its version, add to its changelog, and tag it alongside the app
  release: `plugin-resolve-v0.2.0`, `plugin-lightroom-v0.2.0` (tags only mark the history; the
  release workflow builds on `v*` tags).

