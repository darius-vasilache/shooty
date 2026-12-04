# Shooty — Product & Technical Spec (draft v0.5)

> Living document. Open questions are listed at the end.

## 1. What it is

Shooty is a two-part tool for photographers and videographers (weddings, events, festivals, sessions):

1. **Phone app** — logs where you are during a shoot, syncs each camera's clock to the phone, and lets you drop markers, notes, approximate in/out points and good/bad take flags.
2. **Desktop app** — takes the phone's report(s) plus the folder(s) you imported from your cards and **organizes every photo and clip by location**: into folders on disk, into bins in your editor, or both.

### Principles (non-negotiable)

- **Offline.** No feature requires the internet. No accounts, no cloud, no server. (The only optional exception is anonymous statistics, see §10.)
- **Privacy first.** Location data never leaves the user's devices unless the user moves it. Statistics are opt-in, anonymous and auditable (§10). No third-party map/geocoding requests by default.
- **Open source.** GPL-3.0.
- **Flexible.** Every shoot is different, so grouping rules are configured before the shoot and editable afterwards.
- **Safe with files.** Files are moved, so there is always a preview, never an overwrite, and always an undo journal.
- **Bilingual from day one.** English and Romanian, selectable in settings or following the device.
- **Made in Romania 🇷🇴.** Said quietly but proudly: in the README, the About screens and the website footer.

### Audience

Photographers and videographers using regular or professional cameras (Canon, Sony, Nikon, Fujifilm, Panasonic…). Drones and action cameras are **not** a priority.

### Target software (priority order)

1. DaVinci Resolve
2. Adobe Premiere Pro
3. Adobe Lightroom Classic

### Platforms

- **Phone:** iOS and Android.
- **Desktop:** macOS and Windows.

## 2. User flow

```
BEFORE                    ON THE SHOOT                    BACK HOME
──────                    ────────────                    ─────────
Configure session      →  Start GPS tracking          →   Import cards into a folder
 - predefined places      Sync camera(s) (QR / OCR)       Open Shooty Desktop
 - grouping radius        [Set current location]          Load folder(s) + .shooty report(s)
 - folders / bins / both  Markers / notes / in-out        Preview groups, rename / merge / split
 - naming template        Good / bad take                 Apply: move files, write GPS, export to NLE
                          Stop → export .shooty report
```

## 3. Phone app

### 3.1 Event types (presets) and pre-shoot setup

**Event types** are saved setups. The user picks one and presses **Start**; everything below is pre-filled. Defined in `packages/core/src/presets.ts`.

- **Identity:** name, description, icon (from a fixed set each app maps to its own icons), color.
- **Usual places:**
  - with coordinates, they match by position (a studio, a regular venue);
  - without coordinates, they are **quick-pick buttons** for "Set current location" ("Ceremony", "Reception").
- **Grouping settings:** radius, minimum stop, burst size, transit policy.
- **Output defaults** for the desktop app: folder template, folders / bins / both, write GPS.
- **Built in:** *Wedding*, *Festival*, *Photo session*, *Corporate event*, *Travel / vlog* (localized). They can be duplicated and edited as the user's own.
- **Sharing:** `.shooty-preset` files, offline, like reports.
- **Recorded:** the report records the event it was started from (`event`), so the desktop app shows it and uses its output defaults.

Each session can still adjust these settings before Start:

- **Predefined places** (optional): name + point on map + radius, e.g. "Bride's home", "Church", "Venue", "Forest".
- **Auto-grouping radius**: default ~200 m, adjustable.
- **Minimum dwell time** before a new place counts as a location change (e.g. 5 min).
- **GPS frequency**: battery saver / normal / precise.
- **Cameras in this session**, so the app knows how many syncs to ask for.
- **Default output mode**: folders / bins / both (can be changed on desktop).

### 3.2 During the shoot

- **Background GPS** at low frequency (e.g. every 30 s or 50 m). Indoor precision doesn't matter; we care about significant moves (home → venue → forest, stage A → stage B).
- **Heartbeat fix** every ~2 min even when stationary, so long stays have evidence. (`core` also treats two fixes at the same spot as "didn't move" across any gap, but a heartbeat makes this robust.)
- **Stop** always ends an active manual location, so an override never leaks into the next session.
- **Set current location**: manual override that wins over GPS until the next manual change or "back to automatic".
- **Camera sync** (see §5):
  - **QR**: the phone shows a constantly changing QR code; photograph it or film it for 2–3 s with each camera;
  - **OCR**: point the phone at the camera's screen and it reads the displayed time/timecode.
- **Logging**: marker, note (text or offline dictation), in, out, 👍 good take, 👎 bad take — each stamped with phone time.

### 3.3 Report export (offline)

- A `.shooty` file (versioned JSON schema, defined in `packages/core/src/report.ts`) sent through the share sheet: AirDrop, Quick Share, USB, SD card, anything.
- Later: **local Wi-Fi transfer**. The desktop app shows a QR code with its LAN address and a one-time token; the phone scans it and sends the report directly. No internet involved.

## 4. Desktop app

### 4.1 Inputs

- One or more **operators**. Each has:
  - a folder with their media,
  - one or more `.shooty` reports.
- Teams are processed together, so the same place gets the same name across operators.

### 4.2 Processing

1. **Metadata scan** with `exiftool` (photos incl. RAW) and `ffprobe` (video):
   - photos: `DateTimeOriginal`, `SubSecTime`, `OffsetTime*`, camera model, **camera serial number**;
   - video: `creation_time`, start timecode, frame rate, duration; Sony/Canon XML sidecars where present.
2. **Per-camera clock offset** (camera identified by model + serial):
   - find photos/frames containing the Shooty QR code and compute the exact camera ↔ phone offset;
   - or use OCR readings stored in the report;
   - no sync at all: assume zero offset and show a warning.
   - Record-run video: wall-clock time = `creation_time`; timecode is used only for positions within the clip.
3. **Location assignment** per file, in priority order (implemented in `packages/core/src/organize.ts`):
   1. the active manual location at that moment;
   2. a predefined or manual place, if the interpolated GPS point falls inside its radius;
   3. an automatic place: somewhere any operator's phone **stayed** for at least the minimum dwell time (stay-point detection, merged across operators so revisits and teammates share a group);
   4. an automatic place from a **burst of shots** close together, even if the stop was short (DBSCAN on the remaining shots);
   5. shots taken **between places**: attached to the nearest shot in time (default) or left in "Unknown";
   6. "Unknown" if there's no GPS fix close enough in time.

   Every assignment records its reason, so the preview can explain *why* a file landed where it did.
4. **Naming**: predefined/manual names first; otherwise **offline** reverse geocoding (bundled GeoNames data, nearest town or locality), plus a sequence number: `01 - Bride's home`, `02 - Church`, `03 - Forest`.

### 4.3 Preview (mandatory)

- List and timeline of groups, with thumbnails.
- Rename, merge, split, and manually move files between groups.
- Optional map view (see §7).

### 4.4 Apply

- **Move files** using a configurable template, e.g. `{date}/{seq} - {place}/{operator}/`. Never overwrites; writes an undo journal.
- **Write GPS**:
  - JPEG/HEIF: embedded;
  - RAW (CR3, ARW, NEF, RAF…): XMP sidecar by default (safer), with an option to embed.
- **Photo ratings**: good/bad → stars or color label in XMP (Lightroom Classic reads these on import).
- **Editor export** (see §6).

## 5. Time sync

| Method | Precision | Works with | Note |
|---|---|---|---|
| Phone QR, photographed/filmed by the camera | ~1 frame / sub-second | any camera | primary method |
| OCR of the camera's screen | ~1 s | cameras that show time/TC | convenient, more fragile |
| None | whatever the camera clock says | — | we guide the user to check their camera clock |

**QR payload**: `shooty:v1:<sessionId>:<phoneEpochMs>`, regenerated on every screen refresh (~30–60 Hz).

**Precision**: in/out and good/bad are **approximate** (~0.3–1 s of human reaction error). We treat them as markers or subclips with tolerance, not frame-accurate cuts.

Camera clocks can drift a few seconds per day. That's negligible for a single shoot, but if two syncs exist we interpolate linearly between them.

## 6. Editor integrations

**Architecture rule**: all logic lives in `core` and the desktop app, which produce an already-resolved **plan** (`.shooty-plan.json`): file → bin, markers in frames/TC, ratings, in/out. Plugins are thin executors that read the plan. That way no logic is duplicated in Lua, UXP or anything else.

| Editor | MVP (no plugin) | Plugin (later) |
|---|---|---|
| **DaVinci Resolve** | — | Lua script under `Workspace → Scripts` (expected to work in the free edition): create bins, import media, add markers, clip colors, in/out |
| **Premiere Pro** | FCP7 XML import: bins, markers, in/out | UXP plugin: labels, one-click workflow |
| **Lightroom Classic** | Folders + GPS + ratings in XMP show up on import | Lua plugin (Lightroom Classic SDK): collections per place, pick/reject flags |

## 7. Maps (OpenStreetMap, offline)

- Map data comes from **OpenStreetMap**, rendered with **MapLibre**:
  - `@maplibre/maplibre-react-native` on the phone;
  - `maplibre-gl` on the desktop.
- **No live tile requests by default.** They would leak the user's location to a tile server, and bulk use of `tile.openstreetmap.org` breaks the OSM tile usage policy.
- Instead: **offline region packs** as `.pmtiles` files (Protomaps format, built from OSM data). The user chooses one of:
  - download a region once (explicit opt-in);
  - import a `.pmtiles` file they already have.
- The map is optional. Without it, everything works through lists and the timeline.
- Attribution "© OpenStreetMap contributors" is shown wherever the map is shown (required by the ODbL).

## 8. Tech stack

| Part | Choice | Why |
|---|---|---|
| Monorepo | pnpm workspaces + TypeScript | one language for phone, desktop and UXP |
| `packages/core` | pure TypeScript, no I/O | report schema (zod), offset math, location assignment, clustering, plan generation, XML exporters; tested with Vitest |
| `apps/mobile` | React Native + Expo (dev build) | `expo-location` + `expo-task-manager` for background GPS (free, OSS); `react-native-vision-camera` for QR and OCR; local SQLite storage |
| `apps/desktop` | Electron + React + Vite | runs `core` directly; bundles `exiftool` and `ffmpeg/ffprobe`; macOS + Windows |
| `plugins/resolve` | Lua | runs inside Resolve with no Python install needed |
| `plugins/premiere` | UXP (JS) | Adobe's current API; CEP is deprecated |
| `plugins/lightroom` | Lua (Lightroom Classic SDK) | the only plugin SDK available |

**OCR and open source**: Apple Vision (iOS) and ML Kit (Android) both run offline, but ML Kit is not open source. For an F-Droid build we use an open-source OCR engine on Android (Tesseract or PaddleOCR-lite). QR decoding uses ZXing (open source).

## 8.1 Design & UI

The apps should feel premium, not like a utility.

- **Mobile.** React Native renders real native views, and it is written in TypeScript, so the shared core stays one codebase. Polish comes from:
  - `react-native-reanimated` + `react-native-gesture-handler`: 60/120 fps animations and gestures on the UI thread;
  - `@shopify/react-native-skia`: custom drawing (the live sync QR, the map/timeline visuals);
  - Expo native modules for platform feel: haptics, blur, SF Symbols on iOS;
  - Expo UI for real SwiftUI / Jetpack Compose controls where native look matters.
- **Desktop.** Electron renders with web tech, so there is full CSS freedom (think Linear or Raycast-level polish).
- **One design system.** Shared design tokens (`packages/design-tokens`: colors, type scale, spacing, radii, motion) are consumed by both apps and the website, so everything looks like one product.
- **Dark-first.** Shooters work in dark venues and late at night. Dark theme is the default, with light available. Large touch targets and one-handed use while holding a camera.
- **Accessibility.** Dynamic type and screen-reader labels, in both languages.

## 8.2 Languages (i18n)

- **Locales:** English (`en`, source) and Romanian (`ro`).
  - The user picks *English*, *Română* or *System default* in settings.
  - *System default* follows the device's language list and falls back to English.
- **One shared catalog.** Messages live in `packages/core/src/i18n/`, shared by phone, desktop and plugins.
  - Types make a missing translation a compile error.
  - Tests check that placeholders match across languages.
- **Correct Romanian:**
  - comma-below ș/ț, never cedilla ş/ţ (enforced by a test);
  - quotes „…”;
  - three plural forms: `1 fișier`, `3 fișiere`, `20 de fișiere`. These are implemented in code rather than with `Intl.PluralRules`, so they work on every JS engine.
- **Localized output.** Generated names follow the chosen language, e.g. `Locație necunoscută`, `Locul 3`. Folder names are normalized to Unicode NFC, so diacritics survive macOS ↔ Windows.
- **Not translated:** `.shooty` files, plans and code identifiers stay language-neutral.
- **Future languages:** another language is one more catalog file.

## 9. Licensing

- Code: **GPL-3.0-or-later**.
- **App Store / GPL**: Apple's App Store terms have historically clashed with the GPL (e.g. VLC in 2011). Common mitigations:
  - the project owner publishes the iOS build (as copyright holder they aren't bound by their own license);
  - contributors sign a lightweight CLA, or the license adds an explicit App Store exception (an additional permission under GPLv3 §7).

  To be decided before the first outside contribution lands.
- Map data: © OpenStreetMap contributors, ODbL.
- GeoNames data: CC BY 4.0, attributed in the app.
- Bundled tools:
  - `exiftool`: Artistic/GPL;
  - FFmpeg: use an LGPL or GPL build; both are compatible with GPL-3.0.

## 10. Anonymous statistics (optional)

- **Opt-in, off by default.** Asked once, in plain language, with a "see exactly what is sent" link. Can be turned off at any time.
- **Auditable.** The complete list of events lives in one file, `packages/core/src/telemetry.ts`. Every event is a strict schema: anything not on the list is dropped before it is queued. There's a local log of what was sent.
- **Never sent:**
  - locations, place names, file names or paths;
  - camera serial numbers, notes;
  - exact counts or times;
  - IP-derived location;
  - any persistent identifier, whether a device ID or an install ID.
- **Bucketed.** Counts and durations are sent as ranges ("100-499 files", "3-6h").
- **Offline-friendly.** Events are queued locally and sent only when online. Nothing waits on the network.
- **Backend.** An open-source, self-hosted collector (candidate: Aptabase self-hosted, or a minimal endpoint that validates with the same schema). No third-party analytics SDKs.
- **Builds without telemetry.** The code can be compiled out entirely (e.g. for F-Droid).
- **Events (v1):**
  - `app_opened`;
  - `session_finished`: duration, places, cameras, sync methods, manual location / logging used;
  - `organize_applied`: files, groups, operators, output mode, editors, undone;
  - `error`: a fixed code.

## 11. Milestones

1. **M1 — Photos**: phone (GPS + manual places + QR sync + export) → desktop (scan, offsets, grouping, preview, move, GPS to XMP).
2. **M2 — Video**: video metadata, QR in video, FCP7 XML for Premiere, Resolve script.
3. **M3 — Logging**: markers, notes, in/out, good/bad → plan → Resolve, Premiere, Lightroom ratings.
4. **M4 — Teams & comfort**: multi-operator, local Wi-Fi transfer, OCR of the camera screen, offline maps.
5. **M5 — Full plugins**: Premiere UXP, Lightroom Classic.
6. **Website**: standalone Framer landing page + web docs.

## 12. Open questions

- [ ] App Store + GPL: CLA or a §7 App Store exception?
- [ ] Statistics backend: self-hosted Aptabase or our own minimal collector? Where it is hosted.
- [ ] Website: where the web docs live. Options:
  - Framer CMS;
  - a docs generator (e.g. VitePress / Starlight) built from `docs/` and linked from the Framer page, so the docs stay versioned with the code.
