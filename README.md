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

> **🚧 Early days.** The desktop app works with demo data; the phone app is next. Read the [spec](docs/SPEC.md), open an issue, or star the repo to follow along.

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

| | |
|---|---|
| 📍 **Location grouping** | Automatic clustering, predefined places, or manual overrides, mixed however each shoot needs |
| ⏱️ **Camera clock sync** | Live QR code or screen OCR, per camera body. No timecode hardware needed |
| 🎬 **Photo & video** | RAW, JPEG, HEIF, and video from Canon, Sony, Nikon, Fujifilm, Panasonic and more |
| 🗂️ **Folders and/or bins** | Organize on disk, inside your editor, or both |
| 📝 **Live logging** | Markers, notes, approximate in/out, good/bad takes, mapped onto your footage's timecode |
| 🌍 **Geotagging** | Writes GPS to your photos (XMP sidecars for RAW) |
| 👥 **Teams** | Combine reports from several shooters, with consistent place names across everyone's files |
| 🗺️ **Offline maps** | OpenStreetMap region packs, no live tile requests |
| ↩️ **Safe** | Preview before anything moves, never overwrites, full undo |
| 🌐 **English & Romanian** | Pick your language in settings, or follow your device |
| 🗓️ **Event types** | Saved setups with name, icon, usual places, grouping and folder layout. Pick one and press Start. Share them as files |

## Works with

| | Without a plugin | With the Shooty plugin |
|---|---|---|
| **DaVinci Resolve** | — | Bins, markers, clip colors, in/out |
| **Adobe Premiere Pro** | XML import with bins and markers | One-click import, labels |
| **Adobe Lightroom Classic** | Folders, GPS and ratings on import | Collections per place, pick/reject flags |

## Privacy

Shooty is built so that **your location history never leaves your devices**.

- No accounts, no cloud, no servers.
- Everything works in airplane mode.
- **Optional anonymous statistics, off by default.**
  - Only bucketed counts ("100-499 files"), never locations, names, files or identifiers.
  - The full list of what can be sent is [one file you can read](packages/core/src/telemetry.ts).
- Reports move only the way you choose: AirDrop, USB, SD card, or a direct local-network transfer.
- Maps and place names come from offline data bundled with the app or downloaded only when you ask.

## Download

Get Shooty Desktop from [**Releases**](https://github.com/darius-vasilache/shooty/releases):

| | |
|---|---|
| 🍎 **macOS** 12+ | `.dmg` for Apple chips (`arm64`) or Intel (`x64`) |
| 🪟 **Windows** 10/11 | `.exe` installer (`x64` or `arm64`), in English or Romanian |

The apps aren't signed with paid certificates yet, so the first launch needs one extra click. The release page explains how.

The phone app for iOS and Android is coming next.

## Project structure

```
shooty/
├── packages/core           # ✅ shared TypeScript: report format, clock sync, grouping, event types, i18n, telemetry
├── packages/design-tokens  # ✅ colors, type, spacing, motion for every app
├── apps/desktop            # ✅ Electron (macOS & Windows)
├── apps/mobile             # React Native + Expo (iOS & Android)
├── plugins/resolve     # DaVinci Resolve (Lua)
├── plugins/premiere    # Premiere Pro (UXP)
├── plugins/lightroom   # Lightroom Classic (Lua)
└── docs/               # spec and documentation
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

See [apps/desktop/README.md](apps/desktop/README.md) for a walkthrough and [docs/RELEASING.md](docs/RELEASING.md) for building installers and publishing a release.

## Roadmap

- [ ] **M1 — Photos**: phone logging + QR sync → desktop grouping, moving, geotagging *(desktop ✅, phone next)*
- [ ] **M2 — Video**: video metadata, QR sync in clips, Premiere XML, Resolve script
- [ ] **M3 — Logging**: markers, notes, in/out, good/bad in Resolve, Premiere and Lightroom
- [ ] **M4 — Teams & comfort**: multiple operators, local Wi-Fi transfer, screen OCR, offline maps
- [ ] **M5 — Full plugins**: Premiere UXP, Lightroom Classic

See [docs/SPEC.md](docs/SPEC.md) for details.

## Contributing

Shooty is at the very beginning, so this is the best moment to shape it. Ideas, workflows from your own shoots, and camera metadata samples are all welcome. Open an issue.

## License

[GPL-3.0](LICENSE). Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

---

<div align="center">

Made in Romania 🇷🇴

</div>
