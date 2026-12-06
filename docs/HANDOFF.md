# Handoff: where Shooty stands (December 2026)

For whoever picks this up next, person or AI. Short rules are in `/CLAUDE.md`; the task list and
the owner's "To verify" list are in `docs/TODO.md`. This file explains **what exists, why it's that
way, and what to watch for**.

## The owner
- Darius, Romanian; writes in Romanian (often dictated, so read generously), wants answers in
  Romanian. Develops on a Windows PC and a MacBook, tests on an iPhone; shoots **Canon** (Canon Log 3,
  CR3), sometimes with a team.
- Cares a lot about polish: consistent spacing, nothing that jumps when the language changes,
  clear affordances (what can be pressed must look pressable), square corners, the design of his
  Framer portfolio, the Vercel Web Interface Guidelines.
- Tests on real hardware and reports bugs with screenshots. Anything not yet confirmed by him goes
  to `docs/TODO.md` › "To verify by the owner".
- Wants to be told plainly what was verified and what wasn't (many things here could only be
  tested against fakes: see "Not verified on real hardware" below).

## Desktop app (`apps/desktop`): the most mature part
Flow: **Setup** (members, card folders, phone reports, event type) → **scan** (ExifTool, read cache)
→ **Review** (places, To check, cameras, marks) → **apply** (move/rename, XMP, journal) → **Done**
(undo, send to editing programs).

Built and working (CI green):
- Grouping by place from phone track / file GPS / saved places / event-type places; To check for
  files without a place or with only a file date ("Set the time ›" per file).
- Review: place view (virtualized), photo viewer, clip scrubbing (ffmpeg, log clips in Rec.709),
  selection (click / Ctrl / Shift / drag onto rail places), stars / pick-reject / colour labels
  written as XMP, place ⋯ menu (rename, merge, set position on the map, remove), camera menu
  (assign, rename, fix clock from one photo).
- Same camera model in a team: owner name (OwnerName/Artist) or the member's folder separates
  bodies without serials (`separateSameModels` in `main/scan.ts`; read cache v3).
- Offline maps: built-in world map + downloadable region packs (PMTiles cut from Protomaps by HTTP
  range), offline place names; MapLibre (WebGL2, SwiftShader fallback).
- Preview cache (location, limit, clear), soft JPEG tiles sharpened in the background.
- Recent projects (session saved as you go), folder/file name templates, event types (Settings ›
  Sessions: edit/duplicate/import/export `.shooty-preset`, pick on the first screen).
- First-start setup + profile sync with the phone (QR / file / paste, no account).
- Pixel character with a state machine (now in core), hand-drawn PNG parts (`docs/CHARACTER.md`).
- Storage in one folder (`%APPDATA%/Shooty` etc.), each part movable; Settings tabs.
- Updates (electron-updater from GitHub Releases; macOS opens the page), NSIS installer with own
  artwork and an **"editing programs" page** (`build/installer.nsh`, choices applied at first start).
- Editing programs (`main/addons.ts`, `main/editors.ts`, `plugins/`): DaVinci Resolve Lua script
  and Lightroom Classic plugin, installed/updated/turned off from Settings; Done › "Send to…"
  writes `Editors/session.json` that they read; Premiere Pro FCP7 XML as an option.

## Phone app (`apps/mobile`): prototype, moving fast
- Expo SDK 58, one code base for iPhone and Android. Screens: Setup (same steps as desktop),
  Home (menu: Shoot / Places / Sync / Reports / You; Cameras and the character live under You),
  Session (live view + four big buttons; the record button: tap pauses / resumes, hold 1.4 s stops), Clock (live QR `shooty:v1:<session>:<ms>` refreshed 5×/s), Report (share sheet), Sync
  (QR both ways), Preset editor, Place capture (live GPS precision).
- **Looks like the main camera** (`src/brand/`): `themes.ts` (colours, fonts), `Menu.tsx` (one
  frame: brand header, scrolling list, fixed action, bottom tab bar; brand rows/cursor/help),
  `Actions.tsx` (four session buttons, Liquid Glass via `Glass.tsx`), `types.ts` (pages of rows).
  History: first only colours (owner: "not what I meant"), then each maker's structure incl. left
  rails and Q/i/Fn grids, then the owner asked for tabs always at the bottom and four clear
  buttons instead of grids. Keep that consistency.
- Data on the phone: `state.json` (profile, current session, reports list, the phone's event types)
  and `track.jsonl` (positions from the background task) via `src/files.ts` (localStorage on web).
- Reports are validated with core's `parseReport` and carry the profile; the desktop reads them.
- Live Activity + Dynamic Island with Marker / This place buttons (`src/liveActivity.tsx`,
  `src/live.ts`, expo-widgets). **Not yet seen working by the owner**: You › Live Activity shows the
  reason iOS gives; likely causes are Expo Go or a build without the App Group.
- Distribution: `docs/IOS.md` (own iPhone with Xcode, TestFlight, **EU sideloading via AltStore
  PAL**: paid account, Alternative Terms Addendum, notarization, ADP hosting, source JSON template
  in `apps/mobile/distribution/`), `docs/ANDROID.md` (Expo Go, APK via EAS, Play later).

## Shared core (`packages/core`)
Report schema, presets (`builtInPresets`, `startSession`), profile (per-field timestamps,
tombstones, order-free merge, QR text), clock sync payload, `organize` (grouping), i18n
(`createTranslator`, plural rules), character (`avatar.ts`, `buddy.ts`). Any change to the report
or profile format must stay readable by both apps (add optional fields; don't rename).

## Releases
Tags `v*` trigger `.github/workflows/release.yml` (Windows NSIS universal x64+arm64, macOS DMG).
Drafts v0.1.0-alpha.1/2 exist from an old build with a broken updater; the owner should push new
tags (e.g. v0.1.0-alpha.3 then alpha.4) to test the update end to end. This session couldn't push
tags. Add-on versions live in `plugins/*/package.json` (tags `plugin-<name>-v<version>`).

## Not verified on real hardware (be honest about these)
- Resolve script and Lightroom plugin: tested only against pretend APIs (`plugins/*/mock-*.lua`,
  run by the desktop tests when `lua5.1` exists). Premiere XML import untested in Premiere.
- The NSIS installer page: compiled with makensis in the right include order, not run on Windows.
- Live Activity / Dynamic Island, Liquid Glass, background location in a pocket, Android builds.
- Camera looks vs real camera menus (built from the owner's screenshots, manuals and memory).
See `docs/TODO.md` › "To verify by the owner" for the exact checks.

## Open items worth doing next (details in docs/TODO.md)
The owner's latest phone list (timecode OCR, backup / export, import and continue reports,
previous devices, hand-written folder templates, animated Start, Android parity) is in
docs/TODO.md › "Next for the phone", with a phone-vs-computer feature table.

1. Get the Live Activity working on the owner's iPhone (read You › Live Activity's reason).
2. Event types now sync (2026-12-06): both apps keep them in the profile's `eventTypes` (lists
   from earlier versions are moved in at start); a change to a built-in keeps its id, a removal
   marker puts it back. Owner checks in docs/TODO.md.
3. Phone: camera sync by reading the camera's screen (OCR); in/out, good/bad logs; Android test.
4. Desktop: export choice per event type, Resolve Studio / Premiere panels with Shooty's look later;
   add-on updates without an app update.
5. Code signing (Apple Developer ID, SignPath for Windows), first public alpha.
6. The owner's Instagram for the "Follow me" link next to "Made in Romania" (`AUTHOR_URL` in
   `apps/desktop/src/shared/links.ts` is empty until he gives it).

## How this was worked on
One long session, many small commits on `claude/happy-wozniak-hlkf00` (continued on
`claude/modest-hopper-wtn67g`), each verified with
typecheck + tests + (where possible) driving the real app (Electron under xvfb with Playwright, the
phone app as a web export in an emulated iPhone). Screenshots were shown to the owner before
saying something was done. Keep doing that: build, look, then claim.
