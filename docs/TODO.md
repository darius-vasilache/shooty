# To do

Ideas and decisions from design reviews, so nothing gets lost. Not scheduled yet: pick from here when planning the next milestone. Tick items off as they ship.

Mockup: [review screen canvas](https://claude.ai/artifact/NPvTvqb9jKG3utQo6EGGBD) (private to the owner).

## To verify by the owner

Built and tested here (Linux, software rendering, sample files), not yet confirmed on the owner's Windows PC / Mac with real files. Tick when checked; report what's off.

**Install and updates**
- [ ] Update end to end: install v0.1.0-alpha.3, it finds alpha.4, downloads, "Restart and install" (tags still to push).
- [x] Uninstall on Windows: app gone, `%APPDATA%\Shooty` kept. (Build, install and uninstall confirmed 2026-12-05.)
- [ ] Mac: open the DMG, drag to Applications, "Open Anyway", app runs (untested on a real Mac).
- [ ] Settings › Updates says "You have the latest version" (no more "fetch failed" / "autoDownload").

**Maps and places**
- [ ] The map draws on the real graphics card (and with Settings › Advanced › Hardware acceleration off).
- [ ] "My location" finds you (Windows Location / macOS Location Services).
- [ ] Settings › Maps: check size and download Romania; the map shows streets at a venue.
- [ ] Places get real names ("Biserica…", a park, the neighbourhood) with Romania downloaded.

**Speed and memory of work**
- [ ] Opening the same NAS folder twice: the second time skips reading (Index) and previews are instant.
- [ ] Recent projects: reopen one, all edits back (places, stars, cameras, time fix).
- [ ] Clip scrubbing on hover with Canon / iPhone clips on the NAS (speed, log clips look right).

**Review**
- [ ] Selection checkbox, flags, colour label gradients, bigger check rows.
- [ ] Camera › Rename / Fix the time on real Canon files.
- [ ] Friendly camera names in the list (Canon unchanged, Sony / Nikon codes turned into names).
- [ ] Session name defaults to the root folder (past DCIM), editable.
- [ ] File renaming from Settings › Folders and names, then "Undo the move" puts names back.

**First-start setup and sync**
- [ ] Settings › General › Run setup again: the steps fill from what's already there; "Start your first session" brings back the first screen with you (and the team).
- [ ] Sync › Send shows a QR; Sync › Receive reads a code with the laptop's webcam (or a file) and asks: Combine with mine / Use this one instead.
- [ ] Read the cameras on a card (step 3) on a real Canon card; nicknames show in the review's camera list.
- [ ] A saved place (step 4, e.g. the studio) catches files shot there and names the place after it.
- [ ] Main camera: pick Sony, then Canon, mark Canon as main (setup step 3 or Settings › Sessions › What you shoot with), sync: the phone dresses like Canon. Drop Canon on the computer and sync: the phone takes the next brand, not a random one. On the phone, pick a main camera and sync back: the computer's "Main camera" follows.
- [ ] Sync › Receive on the computer (webcam or file): it shows whose profile it is and asks "Combine with mine / Use this one instead / Cancel"; Cancel goes back to scanning; "Use this one instead" brings the phone's name, character and language too. Keyboard: focus lands on "Combine", Tab stays in the dialog, Esc closes.
- [ ] Setup › + Report with a phone report (made by the new phone version): the same choice shows once for that report; adding the same report again doesn't ask again.
- [ ] Setup step 2 (as a team): a member is added only with a name (Enter or "+ Add member"); emptying a name and leaving the field removes the member; no blank rows reach the phone.

**Settings and storage**
- [ ] First start of the new version moves the old folders into `Shooty/` (Projects, Previews, Maps, Index, Logs, Chromium) without losing anything.
- [ ] Settings › Advanced: move Previews to another drive and back.
- [ ] Your character: shows right of the first screen at your window size, editor, reduced motion stops it.
- [ ] Its animations: breathes, blinks, looks around, takes pictures; waves on hover, hops and shoots on click; falls asleep after a minute and yawns awake; walks while files are read or moved; cheers when done.
- [ ] The Windows log folder fix: no more "A folder can't move inside itself" (logs vs Logs) on first start.
- [ ] Character code: Copy, then Paste in another place (or on the phone) gives the same character; it travels with Sync.
- [ ] Your redrawn PNG parts (docs/CHARACTER.md) show in the app with each character's colours.
- [ ] Spacing: Settings in English and Romanian, every tab: links one under another, nothing shifts when the language changes, hints close to what they explain.
- [ ] "Made in Romania" looks the same on the first screen, setup and Settings.

**Working with files**
- [ ] Drag photos (or a selection) from the list onto a place or "To check" in the left rail.
- [ ] Recent projects: clicking the name opens the project, like the button.
- [ ] Setup › your name: adding a second member changes the hint smoothly, no jump.
- [ ] Settings › Sessions: rename a saved place, give a camera a nickname and an owner; the review shows them, and Sync carries them to the other device.
- [ ] Event types: duplicate Wedding, add a place with coordinates, pick it on the first screen; the review starts with its name and places. Export it and import it on the other computer.
- [ ] Team with two identical cameras (e.g. two R6, clips without serial): each member's files get their own camera row and clock; with "Owner name" set in the camera, it shows "Canon EOS R6 · Ana". The read cache is rebuilt once after this update (first scan a bit slower).
- [ ] Review › a place's ⋯ › Set its position…: the map opens on it; after saving, its files get that GPS when moved. Same in Settings › Sessions › My places.
- [ ] To check › "Set the time ›" on a file with only its file date (e.g. a photo edited or exported elsewhere): it goes to the place where you were at that time.
- [ ] Camera JPEGs on the NAS: tiles appear quickly as before, then turn sharp a few at a time (watch a high-DPI screen); the NAS isn't busier while you scroll.
- [ ] Premiere Pro: after a move, turn on Settings › Sessions › Premiere Pro XML, then Done › Export for Premiere Pro, then in Premiere File › Import the .xml: a bin per place, clips and photos play, labels show.
- [ ] DaVinci Resolve (Windows / Mac): Settings › Sessions › Editing programs shows it found; sort a shoot, Done › Send to DaVinci Resolve; in Resolve open a project, Workspace › Scripts › Shooty: a bin per place, flags, comments. Console (Workspace › Console) shows "[Shooty] Imported N files".
- [ ] Lightroom Classic: Install, restart Lightroom (File › Plug-in Manager lists "Shooty"); sort a shoot, Done › Send to Lightroom Classic; Library › Plug-in Extras › Import the last Shooty session: a collection per place, keywords, stars, picks, labels.
- [ ] Add-ons: turn DaVinci Resolve off in Settings › Sessions (Workspace › Scripts › Shooty disappears after restarting Resolve), on again (back); after an app update with a newer add-on, it updates by itself at start.
- [ ] Windows installer: the page "Your editing programs" shows after the folder, in Romanian when the installer is; untick Premiere Pro: it doesn't appear anywhere in Shooty; tick Resolve: Workspace › Scripts › Shooty is there after the first start.
- [ ] iPhone app on your iPhone (docs/IOS.md, `npx expo run:ios --device` on the Mac): first start, Start a wedding, put the phone in a pocket and walk around (Always location), This place, Marker, Sync a camera (photograph the code with the Canon), Stop, AirDrop the report to the computer and sort with it: places come from the phone, the camera's clock is fixed from the QR photo.
- [ ] Phone ↔ computer sync: Sync with the other device on both; the name, character, places and cameras end up the same.
- [ ] Event types the same on both (2026-12-06): on the computer, Settings › Sessions › Event types › Edit on Wedding, change it, Save: the list says "Built in · Changed"; Put back brings Shooty's own back. On the phone the same (Put back Shooty's version).
- [ ] Event types travel with Sync: make one on the phone and change Festival there, Sync with the computer (both ways): both show on the computer, and the computer's changes reach the phone; delete one on one side, it goes on the other after the next sync. The QR code still reads with a few event types in it.
- [ ] Event types you had before this update are still there on both devices (moved into the profile on the first start).
- [ ] Computer: Event types › Paste from the phone: paste the phone's Share text (AirDrop / Notes / a chat), Add: the type shows with its places; pasting a newer version of the same type updates it (no second copy). Import from a file also opens that text saved as a .txt.
- [ ] Computer: a usual place's radius from a shared event type survives Edit › Save. The radius moves in 25 m steps (50 m – 1 km) on both.
- [ ] Phone event type editor: under the 4 quick layouts, write your own (tap the parts to add them), the example updates as you type; an unknown part shows the warning and Save / Start are off.
- [ ] Sync QR at error correction L (2026-12-06): the iPhone still reads the computer's code and the webcam reads the phone's, from a normal distance; a place saved indoors with Precise Location off no longer empties the profile.
- [ ] The camera looks on a real iPhone: pick Canon, then Sony, Nikon, Fujifilm, Panasonic in Cameras; menus, colours, fonts and the live view change, everything still works. Tell what feels off compared with your own Canon's menus.
- [ ] iPhone: save a place during a session (the crash), with the keyboard open the field and Save stay visible; the four buttons are clear.
- [ ] iPhone (real build, not Expo Go): the Live Activity shows on the Lock Screen and in the Dynamic Island; Marker and This place work from there.
- [ ] If the Live Activity doesn't show: You › Live Activity says why (send it to me).
- [ ] iPhone: You › Animations › Reduced (or iOS Reduce Motion): the character stands still, menu pages and sheets switch without sliding; back to Full and they move again. In Romanian the session says PAUZĂ when paused and Places show "44,4268 N · 26,1025 E".
- [ ] Save where I am (Places): the place lands where you are; the ± m goes down outside.
- [ ] Android: `pnpm mobile` with Expo Go, then an APK from `eas build -p android --profile preview`; a session with the screen off keeps noting places.

## Decided

- **Look:** variant A. Black ground, no cards, no decorative gradients. Michroma for display lines, Tiny5 for labels and numbers, Inter for reading text. All three are OFL, bundled offline, and cover Romanian (ă â î ș ț).
- **Accent:** "Rec" red `#FF453A` for the single main action and for warnings. Nothing else is coloured.
- **Motion:** titles reveal letter by letter, counters count up, tiles fade in one after another. All of it switches off with "reduce motion" and with Settings › Animations › Reduced.
- **No LUT support.** Log footage gets a built-in Rec.709 preview from the published transfer curves; users don't load `.cube` files.

## Next: feedback from the second Windows test (2026-12-04)

Planned in four batches, smallest first. Each batch ships on its own and gets its own end-to-end check.

**Batch 1: bugs and wording (small)**
- [x] **Black window after adding a place without a position.** An empty place sorts last with its time set to "infinity", and formatting that time throws, which takes the whole review down. Fix the empty place (no time range, "No files yet") and add an error screen, so a render error shows a message with "Try again" and "Back to start" instead of a black window.
- [x] **Typing coordinates jumps the cursor to "Name".** The dialog puts focus on its first field each time it re-renders (its close handler is new on every render). Focus only when it opens.
- [x] **Shortcuts follow the platform:** Ctrl and Shift on Windows and Linux, ⌘ and ⇧ on macOS. Never show Mac symbols on Windows. Same for the context menu and tooltips.
- [x] The selection hint at the bottom is cut off: shorten it and let it wrap or hide on narrow windows.
- [x] **Neutral wording in step 1:** no "photographer" / "videographer". Use "Team member" (*Membru echipă*), "Member 1", "Add member"; "You" (*Tu*) when alone stays.

**Batch 2: how selection and marks look**
- [x] **Selected files:** keep the faint red background, drop the white outline, and show a checkbox in the top right corner (rows in To check and tiles in places). Unselected files show the empty checkbox on hover, so it's clear they can be picked.
- [x] **Pick / reject as flags:** a flag for picked, a struck-through flag for rejected. The empty (outline) flag is always there on hover, and clicking it picks; stars likewise show their empty outline.
- [x] **Colour labels as a gradient:** each row (and tile) takes a soft gradient of its label colour coming in from the right edge, instead of a small dot.
- [x] **Bigger previews** in To check rows (about 1.5× the current height).
- [x] Keyboard, as in photo editors: 0–5 stars, P pick, X reject, U clear the flag, on the focused file or the whole selection.

**Batch 3: context menu, regrouped**
- [x] **Location ›** Copy location · Set location manually (same dialog as "Add place": coordinates or a map link, later the map) · Paste location.
- [x] **Camera ›** Assign to another camera (pick from the session's cameras: for files with no serial, or two bodies mixed up) · New camera… (name it; files get their own clock sync) · Back to the camera from the file. The choice changes which clock the files follow, so the times and places update at once. Ties in with "My cameras" later.
- [x] Keep: Move to ›, Stars ›, Pick / Reject, Label ›, Show in folder, Deselect.
- [x] **Camera › Rename camera…** (shown everywhere in the session) and **Fix the time…**: type when one file was really taken; the whole camera's clock moves by the difference (photos and clips), the Cameras list shows "Fixed by hand · +2 min 40 s", and it can be undone.

**Batch 4: previews made once, kept, managed**
- [x] **Never make the same preview twice.** Previews used to go to a temporary folder deleted at every scan. They now stay in a lasting cache keyed by file name + size + modified time (+ preview version), not the folder, so a folder opened again, or the sorted folder after a move, loads its tiles straight away, even from the NAS. The log profile found while drawing is kept with them.
- [x] Default location: the app's data folder. **Settings › Previews:** location (move it to another drive; existing previews move with it), current size and count, size limit (least recently used removed first), "Delete previews of files I've moved" switch, **Clear cache**.
- [x] Pause / resume generating, with progress (see "Previews and cache" below).

**Still open after these:** ~~choosing a place on the offline map~~ (done, see "Choosing places"); the place view and the photo viewer came with the review-updates branches.

## Bugs

- [x] Native `<select>` (language, folder layout) renders white and blue on Windows: replace with our own accessible listbox.
- [x] `color-scheme: dark` missing on `<html>`: Windows scrollbars and inputs render light.
- [x] Display titles need `line-height` ≥ 1.1 so diacritics above capitals (Ă, Â, Î) don't touch the line above.
- [x] Break titles by meaning: words never split; place names wrap instead of being cut off.
- [x] `transition: all` in `styles.css` (3 places): list the animated properties.
- [x] `outline: none` on inputs: use `:focus-visible` with a visible replacement.
- [x] Confirm dialog: close on Esc, trap focus, `overscroll-behavior: contain`.
- [x] Desktop tests assume POSIX paths; make them pass on Windows and macOS.
- [ ] First run on Windows: check title bar buttons, `\` paths and font rendering.

## Recent projects

- [x] After a scan finishes, keep the session in **Recent projects** on the setup screen. Going back from review and reopening the project should restore its processed files, places and review edits immediately. Reuse completed scan results and previews for unchanged files.

- [x] Done: a project file per session (people, folders, reports, every review decision), saved as you work; the first screen lists the last ones. Files are only read once: a read cache keyed by path, size and modified time (QR sync finds included) makes reopening (or analyzing again) check files instead of reading them. Projects whose files were moved stay listed as "files moved".

## Loading files

- [x] Add a **Cancel** button to the photo loading screen. Stop the scan and return to session setup with the selected folders preserved.

## Review screen

- [x] Hero number is the total file count, formatted with `Intl.NumberFormat` (2.911 in Romanian).
- [x] **00 · To check** group, always first: files with no location (from the phone or the file), uncertain time (file date instead of camera clock), files the user sent there, and files that couldn't be read. Filter by reason; per row "Choose place ›" (closest in time listed first) or "Show in folder ›"; "Choose a place for all N ›" for the filtered set. "Set the time ›" on files with only the file's date: type when it was taken; only that file moves, and its place follows the new time (kept in the project).
- [x] Files to check are never moved automatically. Output setting: leave in place (default) or move to `_To check` (`_De verificat`).
- [x] Each place shows 7 tiles and a "+799 files" tile.
- [x] "+N files" opens the **place view**: the whole place, virtualized grid, filter by photos / clips / shooter, multi-select, move the selection to another place or out of the group.
- [x] **Photo viewer:** open any photo full screen; ‹ › and arrow keys, Esc to close, filmstrip, EXIF line (camera, lens, aperture, shutter, ISO, time, shooter), "Move to another place ›".
- [x] Clips are not played. Hovering a clip scrubs through 10 frames with timecode (made on first hover, kept in the preview cache, log clips shown in Rec.709).
- [ ] **Cameras** section (named "Clocks" for a while; see feedback below):
  - [x] filled from metadata (model, serial, shooter, file count);
  - [x] friendly model names (ILCE-7M4 → α7 IV, FX3, RX100 VII; Nikon Z 6_2 → Z6 II; "NIKON CORPORATION" → Nikon);
  - [x] "Fix time ›" on unsynced cameras: type an offset, or pick a photo whose real time you know;
  - [ ] collapses to one line when every camera is synced.

## Selection and marks

- [x] Select files in places and in To check: click, Ctrl/⌘+click to add, Shift+click for a range, Space/Enter from the keyboard, Esc to clear; a bar shows the count and the actions.
- [x] Right click (or the menu key / Shift+F10): move to a place or To check; stars 0–5; pick / reject; colour label; copy a file's location and paste it on others (they join its place and get its GPS); show in folder.
- [x] Marks are written as XMP when files move: xmp:Rating (reject = −1), xmp:Label, xmpDM:good (pick). Inside JPEG/HEIF/TIFF/DNG, in a .xmp sidecar for RAW and clips. Undo puts the old values back.
- [ ] Check how each editor reads them: Lightroom Classic (rating, label), Bridge, Premiere (good), Resolve (via the plugin, later).
- [x] Place view with a virtualized grid for big places (thousands of tiles), with the same selection.

## Previews and cache

- [x] Photos: use the JPEG preview embedded in RAW files (ThumbnailImage / PreviewImage / JpgFromRaw), never decode RAW.
- [x] Videos: ffmpeg bundled (ffmpeg-static, GPL-3 build, unpacked from the asar). One cover frame a tenth into the clip, taken by seeking; a 10-frame filmstrip for hover scrubbing (see Review screen).
- [x] Log footage: Canon Log 3 and Apple Log are recognised (10-bit, not HLG/PQ, from Canon or Apple: those bodies only record 10-bit in log or HDR) and tiles show a Rec.709 preview from the published curves, plus a saturation lift instead of a gamut matrix. Files are never changed. *Still to do:* test with the owner's real Canon Log 3 and Apple Log clips; the log / 709 split on hover.
- [x] Generate previews in the background, visible tiles first, with progress ("Previews 1.252 / 2.911").
- [ ] Keep the cache small: ~320 px WebP thumbnails (~15 KB each), one sprite per clip.
- [x] **Settings › Previews:**
  - cache location (default: app data folder; can move to another drive);
  - current size and file count;
  - size limit (e.g. 1 GB / 5 GB / no limit), least recently used removed first;
  - "Delete a shoot's previews after its files are moved" switch;
  - **Clear cache** button.

## Network shares (NAS, SMB, NFS)

- [x] Scan without per-file disk requests: one directory read per folder (sibling folders in parallel), sidecars looked up in that listing, file size from ExifTool instead of a separate `stat`. 57 files: 497 → 212 file system calls.
- [x] More ExifTool processes (4–8 instead of a quarter of the cores) and 24 files in flight, so network waits overlap.
- [x] `-fast`: don't read JPEGs to the end looking for trailers.
- [x] Grid tiles: the embedded thumbnail for camera JPEGs (no full-file read), the embedded preview for RAW/HEIF, read straight into memory; at most 6 at once, newest request first.
- [ ] Measure on a real TrueNAS share (Windows, SMB) and see what's still slow: listing, metadata or tiles.
- [x] JPEG tiles from the 160 px embedded thumbnail are drawn again from the photo (480 px) in the background, one at a time, only while nothing else is being drawn; the grid swaps them in as they're ready. Remembered in the cache, so a tile left soft is finished next time. Pausing previews pauses it too.
- [ ] Optionally copy from a network share to a local folder first ("Import to this computer"), then sort locally.

## Settings panel

- [x] Opens from the gear in the title bar; slides in from the right; Esc closes it.
- [x] General: language (Auto / English / Română), animations (Full / Reduced).
- [x] Defaults for new sessions: radius, dwell, transit, folder layout, write GPS.
- [ ] Privacy: anonymous statistics, off by default. Hidden for now (strings in core, no UI) until the statistics backend exists.
- [x] About: version, GPL-3.0, link to Releases, Made in Romania.

## Event types

- [x] Settings › Sessions › Event types: Shooty's own (Wedding, Festival, Photo session, Corporate, Travel) and yours. Edit (Shooty's own too, like on the phone: the change keeps its id, Put back restores it), duplicate, delete, export a `.shooty-preset` file, import one (a file or the phone's Share text pasted).
- [x] Editor: name, description, usual places (with or without coordinates / a map link), radius, dwell, between places, folder layout (live example), write GPS.
- [x] First screen: "Event type" (default none = your Settings). The session takes its name, usual places (with a position they catch files; without, they wait in the review), grouping and folder layout; a phone report's own event still wins. Kept in the project, so reopening keeps it.
- [ ] Icon and alone / team in the editor; file names per event type.
- [x] Same editor in the phone app (`apps/mobile/src/screens/PresetEditor.tsx`). Both keep event types in the profile, so Sync carries them (2026-12-06).
- [ ] PC → phone, offline: "Send to phone" shows a QR code with the preset; the phone scans it. Phone → PC: a report already carries its event; offer "Save as event type".

## Feedback from the first real test (Canon EOS R, 132 photos, Windows)

- [x] **Bug:** a warning showed an internal id (`409bb909-5cf0-…`) instead of the shooter's name ("no phone report for …"). Use the shooter's label, and "Shooter 1" when unnamed.
- [x] **Bug:** the folder layout example lost the last letter's diacritic ("Locație necunoscuta"). The path was right; the label's line height plus `overflow: hidden` cut the breve off Ă. Labels now have room above capitals.
- [x] **Legibility:** the face choice is right but small Tiny5 labels are hard to read. Make labels bigger (13–14 px), keep Tiny5 for short labels and numbers only, and use Inter for anything longer than two or three words (sync status, warnings, hints).
- [x] **Setup footer mixes two faces** in one block (Inter sentence + Tiny5 "Made in Romania"). One face per block.
- [x] **Keep proportions on resize:** checked at 1080×680, 1440×900 and 2560×1440. Big screens zoom the whole interface (1.15× from 1800 px up to 2× from 3400 px); each place shows exactly two full rows of tiles at any width.
- [x] **Say what was shot:** before the scan the wording is neutral ("Analyze files", "Reading your files"); after it, the review names the session "Photo session", "Shoot" or "Session" from what was found.
- [x] **"Clocks" then camera names is confusing** for tired people. Call the section "Cameras" again and show the clock status under each camera.
- [x] **Place menu (⋯)** on every place: rename, merge with another place, move all to "To check". Keyboard: Enter opens, arrows move, Esc closes or goes back. Set its position… opens the map with the place's name and current spot.
- [x] **Default destination:** a new folder named after the session (event name or session kind + date, e.g. `Nunta Ioana & Andrei 2026-06-14`), created next to the first card folder; the name is editable, and empty sorts straight into the destination. *Still to do:* a default root folder in Settings.
- [x] **Settings › Folders and file names:** custom folder structure built from tokens (`{date}`, `{seq}`, `{place}`, `{operator}`, `{camera}`, `{event}`), and optional file renaming (e.g. `{date}_{place}_{seq:4}`), with a live example. Renaming is recorded in the undo journal.
- [x] **Previews settings (cache location, size, limit, clear)** are only in the mockup so far; build them (see "Previews and cache").
- [x] **Pause / resume** preview generation, with progress, so a slow laptop isn't busy while you work.
- [x] **My cameras (optional):** (built: setup step and Settings › Sessions › My cameras) a list in Settings of the user's bodies, read from files they've imported (model + serial), each with a nickname and owner ("Canon R6 · Mihai"). It's not needed for grouping (metadata already says which camera), but it:
  - tells two identical bodies apart even when a file has no serial;
  - shows friendly names everywhere;
  - lets the phone app show the right sync tips for that brand (Canon, Sony, Nikon menus differ).
  Asking "what brand do you shoot?" up front isn't needed; offer it after the first import.

## Choosing places

A place is stored as name + latitude + longitude + radius. An address is only an optional label, never required: coordinates are what grouping uses.

- [x] **Phone, on site:** "This place" saves the current GPS fix. The main way; works offline.
- [x] **Add a place during review:** name, plus coordinates or a pasted Google Maps / Apple Maps / OpenStreetMap link (read offline), radius; or no position at all, to send files to by hand. Remove a place: its files go to To check.
- [x] **Drop a pin** on an offline map (desktop): "Pick on the map" in the place dialog (and in Location › Set manually). Click or drag the pin; the red circle is the radius.
  - Built in: a 1.6 MB world map from Natural Earth (land, borders, cities) plus Noto Sans label glyphs (OFL), served from disk over `shooty-map://`.
  - Region packs, Settings › Maps: 24 European countries, detail Roads (z12) / Streets (z13) / Buildings (z14). "Check the size" reads only the index (~2 MB, ~2 s), then "Download N MB". Cut from the daily Protomaps planet build with HTTP range requests (only that region's directories and tiles) and saved as a normal `.pmtiles` file. Romania: ~205 / 365 / 650 MB; Moldova roads: 49 MB in ~8 s.
  - This is the only network use in the app, only on that click, and the panel says so. Map data © OpenStreetMap (ODbL), credited on the map.
  - No WebGL2: a message, and coordinates still work.
  - *Still to do:* phone app; ~~set a place's real position from the place ⋯ menu~~ (done: ⋯ › Set its position…, its files take that GPS); drag the circle edge to set the radius (the slider does it now); a pack for "the area around a point" for shoots abroad outside the list.
- [x] **Paste coordinates or a map link** (Google Maps, Apple Maps, OpenStreetMap): read the latitude and longitude from the link locally. Short links (`maps.app.goo.gl`) would need the internet, so they're not supported.
- [ ] **Search by name** in a small offline index of places from OpenStreetMap (churches, restaurants, venues, parks, towns), downloaded with the map region. Full street-address search offline is too big for now.
- [ ] Show the matched place name (and street, when the index has it) as the label under the pin.
- [ ] Online address search, if ever: only as an explicit opt-in, off by default.

## Output: which editor

- [ ] "Bins" needs a target program. Output setting **Program**: DaVinci Resolve, Premiere Pro, Lightroom Classic (in Lightroom bins become collections). Stored in the event type and in Settings › defaults; shown only when output is "Bins" or "Both".
- [x] Premiere Pro: Done › "Export for Premiere Pro" saves an FCP 7 XML next to the sorted files: File › Import brings a bin per place (clips and photos), colour labels (Red → Rose, Green → Forest…), picks and stars in the log note.
- [x] DaVinci Resolve: a Lua script Shooty installs in Resolve's Scripts › Utility folder (works in the free version). Done › "Send to DaVinci Resolve" hands it the session; in Resolve, Workspace › Scripts › Shooty makes a bin for the session with a bin per place, colour labels as flags, stars and picks in Comments, the place as a keyword. Tested here against a pretend Resolve API (Lua 5.1), not in Resolve itself.
- [x] Lightroom Classic: a plugin Shooty installs in Lightroom's Modules folder (loads by itself). Library › Plug-in Extras › "Import the last Shooty session" adds the files, a collection set for the session with a collection per place, a keyword per place under "Shooty", stars, pick / reject and colour labels. Tested against a pretend Lightroom SDK, not in Lightroom itself.
- [x] Settings › Sessions › Editing programs: install / install again for each, whether the program is found; "Premiere Pro XML on the last screen" (off by default).
- [x] Add-ons kept in `plugins/` (resolve, lightroom, shared), each with its own version and changelog; tags `plugin-<name>-v<version>`.
- [x] Settings › Sessions › Editing programs: per add-on on / off (off takes it out of the program and keeps it out), "Update to x.y.z" when Shooty carries a newer one, "Install again (repair)"; "Update all"; "Keep the add-ons up to date by themselves" (at start). Settings › Updates › Check for updates checks the app and updates the add-ons, and lists their versions.
- [x] Branches `plugin/resolve` and `plugin/lightroom` for each add-on's own work (see plugins/README.md).
- [x] Windows installer: a page "Your editing programs" after the folder, with DaVinci Resolve, Lightroom Classic and Premiere Pro (ticked if found on the computer). On first start the ticked ones get their add-on (Premiere: the XML on the last screen); the others stay off and out of sight. Silent updates skip the page. macOS has no installer: the first-start setup's "where you edit" step decides there (Resolve or Lightroom there installs its add-on; Premiere turns its XML on).
- [ ] Add-on updates without an app update (download a newer add-on from its own GitHub release).
- [ ] Plugins with Shooty's look (a panel in Premiere with the character, Resolve Studio's Workflow Integration): later, on top of these.
- [ ] Choose the program in Settings / the event type and export on its own after the move.

## Working alone or as a team

- [ ] **How you work: Alone / Team**, per event type, chosen again in step 1 (Session).
  - Alone: one folder list and one report, no "Shooter" level in the folder layout, no shooter labels in the UI.
  - Team: one block per shooter (folders + report), "Shooter" level available in the layout, shooter shown on clocks and in the photo viewer.
- [x] Two shooters with the **same camera model**: never tell cameras apart by model.
  1. Body serial number from metadata (already part of the camera key; Canon also writes an internal serial).
  2. [x] No serial: "Owner name" / Artist set in the camera menu ("Canon EOS R6 · Ana").
  3. [x] Neither, and the same model in more than one member's folders: the member whose folder it came from (`#member Ana`). Alone, nothing changes.
  4. [ ] Still ambiguous (both shooters' cards copied into one folder): ask once, showing the two cameras with sample photos and file number ranges.
  - [x] "My cameras" owner from the team: a camera with an owner and no nickname reads "Canon EOS R6 · Mihai".
  - [ ] Remind shooters to set "Owner name" in the camera; the phone app can show this tip when a team session starts.

## Cameras and sources

- [x] One phone is one camera: the lens written into the model ("iPhone 15 Pro Max 120mm") is dropped, and the Cameras list shows one row per body (photos and clips together).
- [x] Phones (Apple, Google, Samsung…) with a time zone in their files are shown as "Phone clock · exact", never "Not synced"; files with their own GPS are placed by it, and one such shot is enough to make a place (no burst of five needed).

- [ ] The owner shoots Canon, not Sony: get real Canon Log 3 clips and CR3 files to test with.
- [x] iPhone footage: GPS and the exact clock are used directly. *Still to do:* use an iPhone in the same session as a sync reference for the other cameras.

## Later

- [x] Mobile app (React Native + Expo), same design language: see "iPhone app" below. Reanimated / Skia not used so far.
- [ ] Framer landing page and web docs.
- [x] Editor plugins: DaVinci Resolve script, Lightroom Classic plugin, Premiere Pro XML (`plugins/`, `main/editors.ts`). Not yet tried in the real programs: see "To verify by the owner".
- [x] Offline place names so places aren't "Place 1": the nearest named venue (church, restaurant, park, hotel…) from the downloaded region, else the neighbourhood or town, else the nearest town on the world map. The user's own name always wins.
- [ ] Code signing: Apple Developer ID; SignPath (free for open source) on Windows.

## Where the app writes

- [x] One folder for everything: `Shooty/` (Windows `%APPDATA%`, macOS `~/Library/Application Support`) with `settings.json`, `Projects/`, `Previews/`, `Maps/`, `Index/`, `Logs/` and `Chromium/` (the window's internals, no longer spread next to the settings). Older layouts move in at first start.
- [x] Settings › Advanced: each folder can be opened, moved elsewhere (files move along) or put back; or move everything at once. Settings are split into tabs: General, Sessions, Maps, Advanced.
- Outside it, on purpose: the undo journal (`.shooty`) and `.xmp` sidecars next to the user's moved files, and the updater's download folder (`shooty-updater`, where the Windows installer expects it).

## Graphics and updates

- [x] WebGL2 everywhere: Chromium may draw WebGL in software (SwiftShader) when the graphics card can't, so the map works on old drivers and with acceleration off.
- [x] Settings › Performance: hardware acceleration on / off, applied after a restart ("Restart now").
- [x] Settings › Updates: check on demand, and automatically at startup (on by default, can be turned off). Windows downloads and installs itself (electron-updater, from GitHub Releases); macOS opens the download page until the app is signed with a Developer ID. A quiet notice appears when a version is ready.
- [x] Installer in the app's look: Windows sidebar and header artwork, a disk image background on macOS; one Windows installer for x64 and ARM.
- [ ] Test the Windows update end to end with two real releases (see "To verify by the owner": alpha.3 → alpha.4).
- [ ] macOS: Developer ID + notarization, then a `zip` target so the Mac app updates itself too.

## First-start setup and sync (same on phone and computer)

- [x] Desktop: welcome (or "I already use Shooty elsewhere" → sync), you (name, language, character), how you work (alone / team + members), what you shoot (brands, cameras read from a card, nicknames), your places, where you edit (sets folder layout and file names), done. Skippable step by step; Settings › General › Run setup again. Existing installs aren't asked.
- [x] The Shooty profile in `core` (zod schema, per-field timestamps, items with removal markers, order-free merge, QR text / file), shared with the phone app.
- [x] Sync without account or server: show a QR, read one with the webcam, save / open a `.shooty-profile` file, paste the code; profile from a phone report too.
- [x] The profile is used: new sessions start with you and the team; saved places catch files (and name the place); camera nicknames show in the review.
- [x] Phone app: the same steps and the same "Sync with the other device" (scan the computer's QR, show its own); put the profile in reports.
- [x] Settings › Sessions: "My places" (rename, add, remove) and "My cameras" (nickname, owner from the team, read a card, remove), the same lists as in the setup; removals travel with Sync. "Set its position…" moves a saved place (coordinates, map link or pin).

## iPhone app (prototype, `apps/mobile`)

- [x] Expo / React Native app sharing core (report, clock QR, profile and sync, event types, character, EN / RO). The character and its state machine moved into core for it.
- [x] First start (name, character, or take everything from the computer by scanning its code); home with event types and Start; session with background location (Always), This place, Marker, Sync a camera (live clock QR, 5 times a second, screen kept on), Stop; the `.shooty` report (with the profile) to the computer through the share sheet; Sync with the other device both ways.
- [x] docs/IOS.md: on your own iPhone (Xcode, free or paid account), TestFlight, and EU sideloading through AltStore PAL (Alternative Terms Addendum, notarization, ADP hosting, source); `apps/mobile/distribution/altstore-source.json` to fill in.
- [x] **Looks like your main camera.** Picking the main camera (setup step "Your main camera", or the Cameras page) dresses the whole app in that maker's style, instantly: Canon-style tabs across the top coloured by kind with numbered pages; a rail of icons on the left for Sony (orange), Nikon (yellow, capitals), Fujifilm (quiet greys, green), Panasonic (blue, capitals); each with its own condensed type. The session screen is a live view (REC and running time, counters, GPS, the theme's frame marks) with a quick menu along the bottom. Other brands (and none) wear Shooty's own look. Our own drawings in each maker's spirit: no logos or copied artwork.
- [x] The looks rebuilt on each maker's menu **structure**, not just colours (docs/PHONE-LOOKS.md): Canon tabs + page numbers + value column + red frame + help line + Q grid; Nikon icon column + centred title + label / value cells + yellow / amber cursor + i menu; Sony top icons + ‹ 1/4 › + numbered choices + orange bar + page squares and key hints + Fn grid; Fujifilm title bar + category column + capitals + BACK / SET + 4 × 4 Q; Panasonic tabs and page numbers on the left + blue bar + Q strip.
- [x] Setup flow like the desktop's: welcome (or take the profile from the computer), you (name, language, character), how you work (alone / team), your main camera (+ others in the bag), your places (save where I am), where you edit, done. The menu (Shoot, Places, Cameras, Sync, Reports, You) holds the same afterwards; "Run setup again" from You.
- [x] Character editor as camera-menu rows (each tap moves to the next value), the same options and code as the desktop.
- [x] Session: four big, clear buttons (This place, Marker, Sync camera, Stop) with counts; Liquid Glass on iOS 26. Menus: › on what opens or acts, ✓ on picked choices, quieter info rows.
- [x] Fields stay above the keyboard; an error screen instead of closing; "This place" notes the place at once and adds its position when it arrives (8 s, else the last known), state always from the latest (fix for the crash when saving a place).
- [x] Live Activity on the Lock Screen and in the Dynamic Island while recording (REC, event, running time, counts) with Marker and This place buttons (expo-widgets; real build, iOS 16.2+, buttons iOS 17+).
- [x] Android set up (background location notification, adaptive icon, APK builds): docs/ANDROID.md.
- [x] Tabs along the bottom in every look (same place everywhere), each look's header on top (page numbers, centred title, ‹ 1/2 ›…); the page's main action (Start) fixed above the tabs, only the list scrolls. Selection frames square and closed all round.
- [x] Event types explained in plain words from their settings (usual places, radius, when a stop counts, between places, folders, GPS) and editable on the phone: name, description, usual places, radius and stop time with − / +, between places, folder layout, GPS; Shooty's own can be changed and put back; new ones. They sync with the computer (in the profile).
- [x] Saving a place: a sheet that follows the GPS live (± m) and saves only a precise fix (or a rough one after 15 s, marked); old last-known positions no longer used.
- [x] You › Live Activity: whether this build can show one, and iOS's reason if it didn't start.
- [x] Phone menus: the same pages in every look (6 rows a page, from data), swipe left / right between pages, page numbers in every header; marks drawn as icons (no ✓ × characters); controls that did nothing removed (Sony ? / MENU, page dots, Fujifilm BACK / SET); tab bar aligned with the content; Sync tab opens Sync directly; main camera marked with an icon (no cut words).
- [x] Session: menu button (the app's menu while recording goes on; Start becomes "Back to recording"); Stop offers Pause; a paused session shows PAUSE and a Resume button, no places noted meanwhile.
- [x] Event type editor: radius and stop time coloured from white to the accent by size; glass back button; Share (the .shooty-preset text through the share sheet).
- [x] Lists dismiss the keyboard by dragging (interactive, like WhatsApp) in the menus, setup and editor.
- [x] Sync event types between phone and computer: `eventTypes` in the profile (per-item time, removal markers, merged like places); a change to a built-in keeps its id, a removal marker puts it back on both.

- [x] Pages slide side by side while swiping (a horizontal pager, like posts); Cameras moved from its own tab into You; reports have a Send button of their own and a hold menu (Send, Rename, Delete).

- [x] One sheet for the whole app (`brand/Sheet.tsx`): rises above the keyboard, dragged down (or tapped outside) to cancel, buttons all the same size (SheetButton), Cancel a real button. Used by Save where I am, Rename, and what a sync scan found.
- [x] Sync scan: the picture dims with a spinner for a moment when a code is read, then a sheet shows whose profile it is (character, name, team / places / cameras) with Combine with mine / Use this one instead / Cancel. Close is a centred full-width button.
- [x] One corner radius per look, used by every shape (buttons, sheets, rows, icon buttons).
- [x] Long press opens a menu right where the finger was (`brand/ContextMenu.tsx`), Liquid Glass where available.
- [x] Desktop: the Receive tab starts the webcam by itself; no paste field. Data folder migration no longer renames "Previews" at every start (EPERM on Windows).

- [x] Sections in menus (a group starts its own page, its title repeated when it runs over): Cameras and Your character under You. Nikon's marks centred in the value cell. No row lit by default on a page where nothing is chosen.
- [x] The sheet drags from anywhere, follows the finger, resists upwards, the shade fades with it; closes by speed or distance; closing from a button slides it away too.

- [x] The recording button: a tap pauses (yellow, clock stands still) or resumes; holding it fills a bar across it and stops the session when full (1.4 s, with a haptic); no dialog.

- [x] On iPhone the sheet is the system's own (Modal pageSheet with swipe dismissal): iOS drags it, closes it, keeps it above the keyboard; the hand-made one stays for Android.

### Next for the phone (asked by the owner on 2026-12-05, not done yet)
- [ ] **Read the timecode / clock from the camera's screen** with the phone camera (OCR) as a second way to sync a camera (report `syncs` already has `method: "ocr"` with `displayed: clock | timecode`). Use the device's text recognition (iOS Vision / Android ML Kit) through an Expo module.
- [ ] **Backup and export settings** like the desktop (profile, event types, the phone's reports): one file out, one file in.
- [ ] **Import reports** from other devices (a team member's `.shooty`), and **continue an existing report** (reopen a stopped one and keep adding).
- [ ] **Previously connected devices** in Sync (the computers this phone synced with, last time) so syncing again is one tap.
- [x] **Folder structure written by hand** with tokens, like the desktop's template field (the four layouts stay as quick choices above it, live example).
- [ ] **Delete / hide built-in event types** from the list; import a shared `.shooty-preset` on the phone.
- [ ] **Animated Start button** (phone and desktop): a red pixel gradient moving across inside the button, off with reduced motion.
- [ ] **Keyboard**: check every field rises with the keyboard and goes back down (Setup name / member / place, Places capture sheet, Session place name, Preset editor); the native interactive dismiss is on for lists.
- [ ] **Android parity**: run on an Android phone (Expo Go, then an APK), fix what differs (fonts, back button, notifications for background location).
- [ ] Live Activity: still unseen on the owner's iPhone (Expo Go can't show it; needs a Mac build with the App Group). You › Live Activity tells why.

### Phone ↔ computer crosscheck (2026-12-06)
Fixed:
- [x] A rough phone fix (iOS Precise Location off) saved a place with a radius over 5 km: the profile no longer parsed, the phone silently started empty and the computer said "Not a Shooty profile". The radius is clamped to 25–5000 m.
- [x] A name over 80 characters (you, a member, a place, a camera nickname) threw the whole profile away on the next save. Names are limited to 80 in the fields, and reading a profile now repairs or drops only the bad item instead of the whole profile.
- [x] The phone's sync QR used error correction M (≈2.3 KB) while the computer's uses L (≈2.9 KB); a big profile crashed the phone's Sync › Show my code. Both use L, coordinates go in with 6 decimals, and a profile too big for one code says to use a file.

Still to align:
- [x] Main camera: the profile has an explicit `mainBrand` (core `mainBrandOf` falls back to the first brand for older profiles; `setBrands` keeps it valid and first). The phone sets it when you pick the main camera; the computer marks one as main in setup and Settings › Sessions.
- [x] Event types: the computer now edits Shooty's own like the phone (same id, Put back); its editor keeps a usual place's radius; the phone has a free template with tokens next to the 4 quick ones; both step the radius by 25 m (50 m – 1 km, `PRESET_RADIUS` in core); the computer imports the phone's Share text (paste, or the text as a file).
- [x] Session defaults in one place: core's `SESSION_DEFAULTS`, used by the phone's explanations and editor and the computer's settings.
- [x] File name cleaning in one place: core `safeFileName` (on top of `sanitizeSegment`) for the phone's report and the computer's event type export.
- [x] Profile from the other device: the computer now asks "Combine with mine / Use this one instead / Cancel" too (after a webcam scan or a file), and when a phone report carrying a profile is added in Setup (once per report). `profile` is an optional field of the report schema (kept loose, read with `parseProfile`; a bad one never fails the report).
- [x] Animations Full / Reduced exists only on the computer; the phone follows the system setting, and only for the character. Now You › Animations on the phone too (kept in `state.json`), combined with the phone's Reduce Motion (either reduces): the character stands still, menu pages, sheets and the long-press menu appear without sliding, REC stops blinking. The hold-to-stop fill stays (feedback, not decoration).
- [x] Phone formats dates, numbers and coordinates by hand (`"ro-RO"` / `toFixed(4)`): use core's `INTL_TAG` and move `formatPosition` to core. Done: `INTL_TAG[locale]` on Home and Clock, core `formatPosition` in both apps (Places, Setup, the place capture); the report's file name uses core `formatLocalDate` in the shoot's own UTC offset.
- [x] The computer can add team members with no name; they reach the phone as blank rows. A new member is saved only with a name, an emptied one is removed, and both apps ignore blank members from older profiles (core `teamMembers`).
- [x] Hardcoded phone strings: REC / PAUSE (`Session.tsx`), Live Activity / ON (`Home.tsx`), ON / OFF (`PresetEditor.tsx`), RO / EN / AUTO (`Home.tsx`), Română / English (`Setup.tsx`, use `LOCALE_NAMES`). Also the Android location notification and the sheets' Close label. Kept on purpose, the same in both languages: GPS, QR, REC inside the Live Activity (a widget can only use its props), the SHOOTY wordmark, the example values in the folder preview.
- [ ] Same thing, different words: ~~Member vs team members~~ (the phone says Team members / Member N / Member's name like the computer; a member with no name shows as "Member 2"); ~~"Sync" vs "Sync with the other device"~~ (the computer's dialog title too; unused `sync.paste` removed); "Sync a camera" vs "Fix the time" stay different on purpose (photographing the clock code vs typing a time by hand). Still open: "Locations noted" vs "points"; "Your main camera / Also in your bag" vs "What you shoot with / My cameras". ~~The phone reuses `desktop.*` keys~~: shared words are `common.*` now; `PresetEditor.tsx` still uses `desktop.operator.remove` and `desktop.options.transit.*` (left for the event types work).

### Phone vs computer: what one has and the other doesn't
| | Phone | Computer |
|---|---|---|
| Show own profile as QR | yes (Sync › Show my code) | yes (Settings › General › Sync with the other device › Send) |
| Scan the other's QR | yes (camera) | yes (webcam, or a file / pasted code) |
| Event types: edit (Shooty's own too, put back) | yes | yes (Settings › Sessions) |
| Event types: share | share sheet (text) | `.shooty-preset` file export / import, paste the phone's text |
| Event types sync between them | yes (in the profile) | yes (in the profile) |
| Saved places | add here (GPS), remove | add by coordinates / map, rename, move, remove |
| Camera nicknames / owners | view | edit |
| Backup / export all settings | no | profile export (file), storage folders |
| Character editor | rows (tap to change) | full editor + code copy / paste |
| Folder / file name templates | 4 quick choices + free folder template in event types | free templates with tokens |
| Clock sync | shows the QR | reads it from photos |
| Reports | makes them | reads them |

- [ ] In / out, good / bad logs during a session.
- [ ] Recording state across app restarts tested on a device; battery use over a whole wedding day.
- [ ] App Store Connect record; first TestFlight build (icon and splash are in `app.json`).

## Your character

- [x] A pixel photographer on the first screen (24 × 30 grid, drawn in code): breathes, blinks, takes a picture now and then (flash, red light), hops and shoots on click; says what comes next. Still with reduced motion.
- [x] Settings › General › Your character: skin, hair (5 styles, 7 colours), top, trousers, camera (photo / cinema / phone), extra (cap, beanie, glasses, headphones), "Surprise me". A short code (`s1h0c1t0p0k0x0`) carries it.
- [x] Phone app: the same character from that code (`apps/mobile/src/Character.tsx`, core's `drawAvatar` / `createBuddy`), carried in the profile sync.
- [x] Animated by a state machine (`packages/core/src/buddy.ts`): a mode from the app (idle on the first screen, working while files are read or moved, happy when done) sets the base loop (breathe / walk); one-offs play on top, at random (blink, look around, take a picture, wave, nod, cheer) or on events (hover: wave; click: hop and take a picture; greet on the welcome screen). Left alone for a minute it falls asleep ("z"s) and wakes with a yawn. Every pose is drawn from the character's options, so any look animates the same way.
- [ ] More: a shrug on errors, looking at the pointer, walking across while moving files.
