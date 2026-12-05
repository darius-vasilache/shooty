<div align="center">

# 📍 Shooty

**Shoot anywhere. Come home to footage that's already sorted by place.**

An open-source, offline, privacy-first companion for photographers and videographers.
Your phone remembers *where* you were. Your computer sorts *what* you shot.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
![Status: alpha](https://img.shields.io/badge/status-alpha-orange)
![Offline](https://img.shields.io/badge/works-100%25%20offline-success)

**English** · [Română](README.ro.md)

</div>

---

> **🚧 Alpha.** Shooty Desktop already sorts real cards (photos and clips) on Windows and macOS; the iPhone app is a first prototype. Read the [spec](docs/SPEC.md), open an issue, or star the repo to follow along.

![Shooty Desktop: review](docs/images/desktop-review-en.jpg)

## The problem

A wedding day: getting ready at home, a ceremony a few kilometers away, portraits in a forest, a reception at the venue. A festival: five stages, three days.

You come home with thousands of files named `DSC04821.ARW` and `C0153.MP4`, and you spend the first hour of the edit figuring out what was shot where.

## How Shooty works

```
   📱 On the shoot                               💻 Back home
 ┌───────────────────────┐                   ┌──────────────────────────────┐
 │ • logs your location  │   .shooty file    │ • reads your card folders    │
 │ • syncs camera clocks │ ───────────────▶  │ • matches every file to a    │
 │ • markers, notes,     │  AirDrop / USB /  │   place using its timestamp  │
 │   in/out, good/bad    │  local Wi-Fi      │ • moves files into folders,  │
 └───────────────────────┘                   │   bins, or both              │
                                             └──────────────────────────────┘
```

1. **Before the shoot**, pick an event type (*Wedding*, *Festival*, *Photo session*… or your own, with its name, icon, usual places and settings) and press Start.
2. **During the shoot**, your phone quietly logs significant location changes in the background. You can also tap **Set current location** at any time.
3. **Sync each camera** in seconds by photographing a live QR clock on your phone, or by pointing your phone at the camera's screen.
4. **Log as you go**: drop markers and notes, flag good and bad takes, mark rough in and out points.
5. **At home**, load your card folders and the `.shooty` report into Shooty Desktop. Preview the groups, adjust them, then apply.

```
Wedding_2026-06-14/
├── 01 - Bride's home/
├── 02 - Church/
├── 03 - Forest/
└── 04 - Venue/
```

## Features

### In Shooty Desktop today

| | |
|---|---|
| 📍 **Grouping by place** | Places come from the phone report, from the GPS in your files (phones, some cameras), or from places you saved (the studio, the church you always shoot in). Rename, merge, add a place by coordinates, a map link or a pin on the map |
| 🔍 **Review before anything moves** | Every place with its photos and clips; **To check** gathers files with no place or an uncertain time. Place view for big groups, full-screen photo viewer, clips scrub on hover (log footage shown in Rec.709) |
| ⭐ **Select and mark** | Click, Ctrl/⌘ and Shift to select, drag onto a place; stars, pick / reject flags and colour labels, also from the keyboard. Saved in standard XMP fields (rating, label, pick) when files move |
| 📷 **Cameras and clocks** | One row per body with friendly names (ILCE-7M4 → α7 IV); rename a camera, move files to another camera, or fix its clock from one photo whose real time you know |
| 🗂️ **Folders and file names** | Your own folder structure and file names from tokens (`{date}`, `{place}`, `{seq}`, `{camera}`, `{operator}`…), with a live example |
| 🗺️ **Offline maps** | A small world map built in; download your country once (roads, streets or buildings) and places get real names ("Biserica Sf. Nicolae", a park, the neighbourhood). The download is the only time the app goes online |
| ⚡ **Fast on a NAS** | Files are read once: reopening a folder checks them instead of reading them again, and previews are kept in a cache you control (location, size limit, clear) |
| 🕘 **Recent projects** | Every session is saved as you work; reopen it with all your edits |
| ↩️ **Safe** | Preview before anything moves, never overwrites, full undo (names and marks too) |
| 👥 **Alone or as a team** | One block per team member, each with their folders and report |
| 🔄 **One profile, every device** | A first-start setup (you, your team, your cameras, your places, the editor you use) and **Sync with the other device** by QR code, file or pasted code. No account |
| 👾 **Your character** | A little pixel photographer who looks like you and animates while you work. [Redraw it](docs/CHARACTER.md) if you like |
| 🌐 **English & Romanian** | Pick your language in settings, or follow your device |
| 🔧 **Yours to tidy** | Everything the app keeps sits in one folder; move any part of it to another drive. Updates install from the app (Windows) |

### Coming

| | |
|---|---|
| 📱 **Phone app** | Logs your location, syncs camera clocks with a live QR code or by reading the camera's screen, markers and notes, the same profile and character |
| 📝 **Live logging** | Markers, notes, approximate in/out, good/bad takes, mapped onto your footage's timecode |
| 🎞️ **Editor bins** | Bins in Resolve and Premiere, collections in Lightroom, from the same review |
| 🗓️ **Event types** | Saved setups with name, icon, usual places, grouping and folder layout. Pick one and press Start; share them as files or by QR |

## Works with

Shooty installs a small add-on in your editing program (Settings › Sessions › Editing programs). After a session is sorted, **Send to…** on the last screen brings it in:

| | What you get |
|---|---|
| **DaVinci Resolve** (free and Studio) | Workspace › Scripts › Shooty: a bin per place, colour labels as flags, stars and picks in the comments |
| **Adobe Lightroom Classic** | Library › Plug-in Extras: a collection and a keyword per place, stars, pick / reject, colour labels |
| **Adobe Premiere Pro** | An XML to import (turn it on in settings): a bin per place, colour labels |

Panels with Shooty's own look inside each program come later.

## Privacy

Shooty is built so that **your location history never leaves your devices**.

- No accounts, no cloud, no servers.
- Everything works in airplane mode.
- **Optional anonymous statistics, off by default.**
  - Only bucketed counts ("100-499 files"), never locations, names, files or identifiers.
  - The full list of what can be sent is [one file you can read](packages/core/src/telemetry.ts).
- Reports move only the way you choose: AirDrop, USB, SD card, or a direct local-network transfer.
- Maps and place names come from offline data bundled with the app or downloaded only when you ask.
- The app goes online only when you ask it to: downloading a map region, or checking for updates (at startup, can be turned off).

## Download

Shooty Desktop comes from [**Releases**](https://github.com/darius-vasilache/shooty/releases) (the first alpha is being tested now):

| | |
|---|---|
| 🍎 **macOS** 12+ | `.dmg` for Apple chips (`arm64`) or Intel (`x64`) |
| 🪟 **Windows** 10/11 | one `.exe` installer for `x64` and `arm64`, in English or Romanian |

On Windows the app updates itself. On macOS it tells you when there's a new version and opens the download page.

The apps aren't signed with paid certificates yet, so the first launch needs one extra click. The release page explains how.

The iPhone app is a prototype for now: build it on a Mac ([docs/IOS.md](docs/IOS.md)); in the EU it can be installed without the App Store through AltStore PAL. Android comes later.

## Project structure

```
shooty/
├── packages/core           # ✅ shared TypeScript: report format, clock sync, grouping, profile & sync, event types, i18n
├── packages/design-tokens  # ✅ colors, type, spacing, motion for every app
├── apps/desktop            # ✅ Electron (macOS & Windows)
├── apps/mobile             # 🧪 React Native + Expo: iPhone prototype (Android later)
├── plugins/                # 🔜 DaVinci Resolve, Premiere Pro, Lightroom Classic
└── docs/                   # spec, to-do, releasing, the character
```

## Development

Requires Node.js 22+ and pnpm (`npm install -g pnpm@10`).

```bash
npm install -g pnpm@10
pnpm install
pnpm desktop                      # run the desktop app
pnpm demo ~/Desktop/shooty-demo   # generate a demo shoot (needs ImageMagick)
pnpm test
```

To build an installer on your own machine: `pnpm --filter @shooty/desktop dist:win` (or `dist:mac`); it lands in `apps/desktop/dist/`.

See [apps/desktop/README.md](apps/desktop/README.md) for a walkthrough, [docs/RELEASING.md](docs/RELEASING.md) for publishing a release, and [docs/TODO.md](docs/TODO.md) for what's being worked on.

## Roadmap

- [x] **Desktop: sort a shoot.** Read cards and NAS folders, group by place, review, move, geotag, undo
- [x] **Desktop: review like an editor.** Selection, stars, flags, labels, XMP; place view, photo viewer, clip scrubbing; camera clock fixes
- [x] **Desktop: comfort.** Offline maps and place names, recent projects, preview cache, folder and file name templates, updates
- [x] **One profile.** First-start setup and device-to-device sync, your character
- [ ] **First public alpha** of the desktop app (Windows, macOS): testing now
- [ ] **Phone app**: location log, QR clock sync, the same setup, sync and character *(iPhone prototype: [docs/IOS.md](docs/IOS.md), EU sideloading with AltStore PAL)*
- [ ] **Logging**: markers, notes, in/out, good/bad from the phone onto your footage
- [ ] **Editors**: Premiere XML, Resolve script, Lightroom collections, then full plugins
- [ ] **Teams & comfort**: same-camera teams, event type editor, map search by name, local Wi-Fi transfer, screen OCR
- [ ] **Signed apps**: Apple Developer ID, Windows code signing

The detailed list is in [docs/TODO.md](docs/TODO.md); the design is in [docs/SPEC.md](docs/SPEC.md).

## Contributing

Shooty is at the very beginning, so this is the best moment to shape it. Ideas, workflows from your own shoots, and camera metadata samples are all welcome. Open an issue.

## License

[GPL-3.0](LICENSE). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

---

<div align="center">

Made in Romania 🇷🇴

</div>
