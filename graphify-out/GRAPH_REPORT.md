# Graph Report - shooty  (2026-12-06)

## Corpus Check
- 98 files · ~53,344 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 3)

## Summary
- 1053 nodes · 2037 edges · 68 communities (57 shown, 11 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 73 edges (avg confidence: 0.86)
- Token cost: 427,548 input · 0 output

## Community Hubs (Navigation)
- Apply & Metadata Writing
- Event Presets & Locales
- Electron Builder Config
- Release Workflow
- Core Package & Telemetry
- Review Screen Types
- Organize & Describe Core
- Desktop App Shell
- Review Actions & Paths
- Media Plan & Test Fixtures
- Main Process & IPC
- Product Spec & Roadmap
- Thumbnails & Video
- Preload Bridge API
- Apply, Undo & Backlog
- Demo Shoot Generator
- i18n Catalogs
- Preview Cache & QR
- Context Menus
- Add Place & Crash Dialogs
- Geo & DBSCAN Clustering
- Desktop Package Metadata
- Desktop Dependencies
- Desktop README & Security
- CI Workflow
- Base TS Config
- Clock Sync & QR Design
- Design Tokens Package
- Preview Cache Store
- Renderer TS Config
- Coordinate Parsing
- Root Workspace Package
- Review Screenshot (EN)
- Release & Signing Docs
- Clock Model
- Prefs & i18n Context
- Log Profile Conversion
- Design Tokens Source
- Desktop Scripts
- Check Section UI
- Settings Screen
- Done Screenshot (RO)
- Phone App & Reports
- Translator & Warnings
- Desktop TS Config
- Editor Integrations
- Review Screenshot (RO)
- Setup Screenshot
- Core Algorithms Docs
- Core TS Config
- Electron Vite Config
- Core Build Config
- Tokens Build Config
- Report Parsing
- Tokens TS Config
- Main Logging
- Repository Metadata
- Asset Type Decls
- pnpm Workspace
- electron-builder dep
- Michroma font dep
- Tiny5 font dep
- Inter font dep
- qrcode dep
- design-tokens dep
- qrcode types dep
- vite dep
- vitest dep

## God Nodes (most connected - your core abstractions)
1. `Review()` - 54 edges
2. `ShootyApi` - 26 edges
3. `LatLon` - 26 edges
4. `organize()` - 25 edges
5. `registerIpc()` - 24 edges
6. `To Do (design review backlog)` - 21 edges
7. `useI18n()` - 19 edges
8. `scan()` - 18 edges
9. `applyMoves()` - 16 edges
10. `App()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `Editor Compatibility (Resolve, Premiere, Lightroom)` --semantically_similar_to--> `Editor Integrations`  [INFERRED] [semantically similar]
  README.md → docs/SPEC.md
- `Privacy (location history never leaves devices)` --semantically_similar_to--> `Anonymous Statistics (opt-in, bucketed, auditable)`  [INFERRED] [semantically similar]
  README.md → docs/SPEC.md
- `Roadmap M1-M5` --semantically_similar_to--> `Milestones M1-M5 + Website`  [INFERRED] [semantically similar]
  README.md → docs/SPEC.md
- `@shooty/core organize() live in UI` --references--> `core module: organize (place per file, groups)`  [INFERRED]
  apps/desktop/README.md → packages/core/README.md
- `How Shooty Works (phone logs -> .shooty file -> desktop sorts)` --references--> `.shooty Report (versioned JSON)`  [INFERRED]
  README.md → docs/SPEC.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Location Assignment Pipeline (spec + core modules)** — docs_spec_location_assignment, packages_core_readme_organize, packages_core_readme_track, packages_core_readme_cluster, docs_spec_stay_point_detection, docs_spec_dbscan [INFERRED 0.85]
- **Camera Clock Sync Flow** — docs_spec_time_sync, docs_spec_qr_payload, packages_core_readme_qr, packages_core_readme_clock, apps_desktop_readme_sync_qr, docs_spec_clock_offset [INFERRED 0.85]
- **Plan-based Thin Editor Plugins** — docs_spec_shooty_plan, docs_spec_resolve_lua_plugin, docs_spec_premiere_uxp_plugin, docs_spec_fcp7_xml, docs_spec_lightroom_lua_plugin [EXTRACTED 1.00]
- **Post-sort actions on Done screen** — docs_images_desktop_done_ro_open_folder_action, docs_images_desktop_done_ro_undo_move, docs_images_desktop_done_ro_new_session [EXTRACTED 1.00]
- **Photo sorting pipeline: clock sync, place grouping, folder output** — docs_images_desktop_review_en_camera_clock_sync, docs_images_desktop_review_en_grouping_settings, docs_images_desktop_review_en_places_list, docs_images_desktop_review_en_folder_layout, docs_images_desktop_review_en_output_preview [INFERRED 0.85]
- **Review step pipeline: clock sync -> location grouping -> output folders/geotags** — docs_images_desktop_review_ro_camera_clock_sync, docs_images_desktop_review_ro_grouping_settings, docs_images_desktop_review_ro_location_grouping, docs_images_desktop_review_ro_folder_structure, docs_images_desktop_review_ro_gps_geotag_xmp [INFERRED 0.75]
- **Session inputs feeding footage analysis** — docs_images_desktop_setup_operator, docs_images_desktop_setup_card_folders, docs_images_desktop_setup_shooty_report, docs_images_desktop_setup_analyze_footage [INFERRED 0.85]

## Communities (68 total, 11 thin omitted)

### Community 0 - "Apply & Metadata Writing"
Cohesion: 0.05
Nodes (66): exiftool-vendored@^39.4.0, ApplyDeps, applyMoves(), ensureDir(), errorMessage(), gpsTags(), JournalEntry, markTags() (+58 more)

### Community 1 - "Event Presets & Locales"
Cohesion: 0.06
Nodes (42): LOCALES, MessageKey, BUILT_INS, BuiltIn, builtInPresets(), EventPreset, EventPresetInput, eventPresetSchema (+34 more)

### Community 2 - "Electron Builder Config"
Cohesion: 0.05
Nodes (43): build, appId, artifactName, asarUnpack, copyright, directories, dmg, files (+35 more)

### Community 3 - "Release Workflow"
Cohesion: 0.06
Nodes (41): name, runs-on, steps, strategy, concurrency, cancel-in-progress, group, GH_TOKEN (+33 more)

### Community 4 - "Core Package & Telemetry"
Cohesion: 0.07
Nodes (33): dependencies, zod@^4.6.7, description, devDependencies, @types/node@^26.6.11, typescript@^7.0.2, vitest@^5.1.2, exports (+25 more)

### Community 5 - "Review Screen Types"
Cohesion: 0.10
Nodes (25): CheckReason, joinPath(), KIND_LABEL, LOG_LABEL, Props, separator(), TOKEN_LABEL, OperatorDraft (+17 more)

### Community 6 - "Organize & Describe Core"
Cohesion: 0.12
Nodes (21): MoveInstruction, SyncPoint, LatLon, Locale, activeManualPlace(), Assignment, AssignmentReason, DEFAULT_OPTIONS (+13 more)

### Community 7 - "Desktop App Shell"
Cohesion: 0.15
Nodes (25): App(), analyze(), apply(), run(), undoAll(), message(), Screen, Done() (+17 more)

### Community 8 - "Review Actions & Paths"
Cohesion: 0.11
Nodes (21): formatDuration(), parentFolder(), Review(), groupName(), markOne(), openContext(), placeActions(), same() (+13 more)

### Community 9 - "Media Plan & Test Fixtures"
Cohesion: 0.13
Nodes (23): MediaItem, Plan, UNKNOWN_GROUP_ID, ReportInput, at(), CAMERA, CAMERA_FAST_MS, CHURCH (+15 more)

### Community 10 - "Main Process & IPC"
Cohesion: 0.12
Nodes (23): allow(), allowedFolders, cleanMarks(), decodeQr, exiftool, here, isAllowed(), isAllowedRoot() (+15 more)

### Community 11 - "Product Spec & Roadmap"
Cohesion: 0.10
Nodes (22): Shooty Product & Technical Spec (draft v0.5), Aptabase self-hosted (candidate backend), Shared Design Tokens (packages/design-tokens), Framer Landing Page + Web Docs, i18n: English & Romanian shared catalog, Licensing (GPL-3.0-or-later, App Store question), MapLibre, Milestones M1-M5 + Website (+14 more)

### Community 12 - "Thumbnails & Video"
Cohesion: 0.13
Nodes (14): createThumbnailer(), build(), embeddedImage(), JPEG, newestFirstQueue(), Resize, tileSource(), ToDisplay (+6 more)

### Community 13 - "Preload Bridge API"
Cohesion: 0.08
Nodes (3): api, Window, ShootyApi

### Community 14 - "Apply, Undo & Backlog"
Cohesion: 0.14
Nodes (22): src/main/apply.ts (move, write GPS, journal), Apply (move files, write GPS, ratings, editor export), Undo Journal, XMP Sidecar for RAW, To Do (design review backlog), Working Alone or as a Team, Same-model Camera Disambiguation (serial, folder, owner name), Cameras Section (clock status per camera) (+14 more)

### Community 15 - "Demo Shoot Generator"
Cohesion: 0.10
Nodes (18): ana, canon, CHURCH, exifDate(), exiftool, ffmpeg, FOREST, HOME (+10 more)

### Community 16 - "i18n Catalogs"
Cohesion: 0.17
Nodes (15): I18nProvider(), en, CATALOGS, createTranslator(), DEFAULT_LOCALE, INTL_TAG, LOCALE_NAMES, PluralCategory (+7 more)

### Community 17 - "Preview Cache & QR"
Cohesion: 0.11
Nodes (11): Entry, PREVIEW_VERSION, PreviewCache, PreviewIdentity, previewKey(), PreviewStats, createQrDecoder(), ThumbSource (+3 more)

### Community 18 - "Context Menus"
Cohesion: 0.14
Nodes (16): ContextMenu(), IconName, Menu(), MenuItem, MenuPopup(), choose(), onKeyDown(), paths (+8 more)

### Community 19 - "Add Place & Crash Dialogs"
Cohesion: 0.17
Nodes (12): AddPlace(), add(), close(), formatPosition(), NewPlace, Crash, Labels, Props (+4 more)

### Community 20 - "Geo & DBSCAN Clustering"
Cohesion: 0.24
Nodes (13): dbscan(), neighbours(), NOISE, centroid(), distanceMeters(), interpolate(), toRad(), weightedCentroid() (+5 more)

### Community 21 - "Desktop Package Metadata"
Cohesion: 0.13
Nodes (16): author, name, dependencies, ffmpeg-static@^5.3.0, zxing-wasm@^3.1.8, description, homepage, license (+8 more)

### Community 22 - "Desktop Dependencies"
Cohesion: 0.12
Nodes (16): devDependencies, electron@^45.6.1, react@^19.3.1, react-dom@^19.3.1, @shooty/core@workspace:*, @types/node@^26.6.11, @types/react@^19.3.3, @types/react-dom@^19.3.0 (+8 more)

### Community 23 - "Desktop README & Security"
Cohesion: 0.14
Nodes (15): Shooty Desktop README, Demo Shoot Generator (pnpm demo, ImageMagick), @shooty/core organize() live in UI, Desktop Packaging (dist:mac / dist:win), src/renderer React UI (EN/RO), src/main/scan.ts (exiftool media scan), Renderer index.html, Renderer Content-Security-Policy (self, shooty-thumb:) (+7 more)

### Community 24 - "CI Workflow"
Cohesion: 0.12
Nodes (15): runs-on, steps, jobs, core, name, on, pull_request, push (+7 more)

### Community 25 - "Base TS Config"
Cohesion: 0.13
Nodes (15): compilerOptions, declaration, exactOptionalPropertyTypes, forceConsistentCasingInFileNames, isolatedModules, lib, module, moduleResolution (+7 more)

### Community 26 - "Clock Sync & QR Design"
Cohesion: 0.16
Nodes (14): src/main/sync.ts + qr.ts (ZXing WASM QR detection), Per-camera Clock Offset, Clock Drift Linear Interpolation, Electron + React + Vite (desktop), OCR of Camera Screen, Open-source OCR for F-Droid (Tesseract / PaddleOCR-lite), pnpm Workspaces + TypeScript Monorepo, QR Payload shooty:v1:<sessionId>:<phoneEpochMs> (+6 more)

### Community 27 - "Design Tokens Package"
Cohesion: 0.15
Nodes (13): description, devDependencies, typescript@^7.0.2, exports, files, typescript, license, name (+5 more)

### Community 28 - "Preview Cache Store"
Cohesion: 0.33
Nodes (6): openPreviewCache(), drop(), file(), save(), saveNow(), trim()

### Community 29 - "Renderer TS Config"
Cohesion: 0.15
Nodes (12): compilerOptions, jsx, lib, module, moduleResolution, noEmit, paths, types (+4 more)

### Community 30 - "Coordinate Parsing"
Cohesion: 0.23
Nodes (5): root, parseCoordinates(), parseDecimal(), parseDms(), valid()

### Community 31 - "Root Workspace Package"
Cohesion: 0.15
Nodes (12): engines, node, license, name, packageManager, private, scripts, build (+4 more)

### Community 32 - "Review Screenshot (EN)"
Cohesion: 0.20
Nodes (9): Shooty Desktop Review Screen (EN screenshot), Event Sidebar (Nunta Ioana & Andrei), File Summary (57 files, 4 places, 2 shooters), Folder Layout '01 - Place / Shooter', Output Folder Preview, Output Settings (destination, folder layout, write location), Places List (detected/planned stops with file counts), QR Code Clock-Sync Photo (+1 more)

### Community 33 - "Release & Signing Docs"
Cohesion: 0.25
Nodes (11): Release Notes Template, Release Download Table (mac arm64/x64, win x64/arm64), First Launch Instructions (unsigned app), SHA256SUMS.txt checksums, Releasing Shooty Desktop, Code Signing (ad-hoc mac, unsigned win; Developer ID / SignPath later), electron-builder, App Icon (build/icon.svg -> png/ico) (+3 more)

### Community 34 - "Clock Model"
Cohesion: 0.25
Nodes (8): ParsedTime, buildClockModel(), ClockModel, TimeBasis, unsyncedToPhoneTime(), decodeSyncPayload(), encodeSyncPayload(), SyncPayload

### Community 35 - "Prefs & i18n Context"
Cohesion: 0.27
Nodes (6): I18nContext, Prefs, PrefsContext, PrefsProvider(), MotionPreference, react

### Community 36 - "Log Profile Conversion"
Cohesion: 0.29
Nodes (9): APPLE, appleLogToLinear(), canonLog3ToLinear(), detectLogProfile(), GREY, linearToDisplay(), LOG_PROFILES, logToDisplayLut() (+1 more)

### Community 37 - "Design Tokens Source"
Cohesion: 0.20
Nodes (10): color, ColorScheme, ColorToken, cssVariables(), font, kebab(), motion, radius (+2 more)

### Community 38 - "Desktop Scripts"
Cohesion: 0.20
Nodes (10): scripts, build, demo, dev, dist:mac, dist:win, electron:ensure, start (+2 more)

### Community 39 - "Check Section UI"
Cohesion: 0.22
Nodes (5): CheckSection(), choices(), labelClass(), MarkControls(), Icon()

### Community 40 - "Settings Screen"
Cohesion: 0.33
Nodes (7): Settings(), formatBytes(), shortPath(), usePrefs(), Segmented(), Toggle(), useDialog()

### Community 41 - "Done Screenshot (RO)"
Cohesion: 0.22
Nodes (9): Desktop Done Screen (Romanian) Screenshot, Done Screen (Gata, totul e sortat), Location Metadata Writing to Files, New Session Action (Sesiune nouă), Open Folder Primary Action (Deschide folderul), Romanian Localization, Three-Step Stepper (Sesiune / Verificare / Gata), Summary Stats (Files count, Locations count, location written to files) (+1 more)

### Community 42 - "Phone App & Reports"
Cohesion: 0.24
Nodes (10): Background GPS + heartbeat fix, Event Types (presets), Local Wi-Fi Report Transfer, Shooty Phone App, Set Current Location (manual override), .shooty-preset file, .shooty Report (versioned JSON), Event Types Manager (+2 more)

### Community 43 - "Translator & Warnings"
Cohesion: 0.28
Nodes (5): I18n, describeWarning(), WarningLabels, LocalePreference, Translator

### Community 44 - "Desktop TS Config"
Cohesion: 0.22
Nodes (8): compilerOptions, noEmit, paths, types, extends, include, @shooty/core, @shooty/design-tokens

### Community 45 - "Editor Integrations"
Cohesion: 0.36
Nodes (8): DaVinci Resolve, Editor Integrations, FCP7 XML Export, Adobe Lightroom Classic, Lightroom Classic Lua Plugin, Adobe Premiere Pro, Premiere UXP Plugin, Resolve Lua Script Plugin

### Community 46 - "Review Screenshot (RO)"
Cohesion: 0.43
Nodes (8): Desktop Review Screen (Romanian) Screenshot, Camera Clock Sync (Ceasuri), Output Folder Structure (Loc / Fotograf), Write Location into Photos (XMP sidecar), Grouping Settings (Grupare), Location Grouping (Locații), QR Code Clock Sync Frame, Wizard Steps (Sesiune / Verificare / Gata)

### Community 47 - "Setup Screenshot"
Cohesion: 0.32
Nodes (7): Desktop Setup Screen (Sesiune Nouă), Analyze Footage Action (Analizează filmarea), Card Folders (Foldere de pe carduri), Dark Editorial UI Style (wide display type, red accent, pixel mono labels), Operator (camera person entry), Three-step Session Wizard (Sesiune / Verificare / Gata), Phone .shooty Report (Rapoarte de pe telefon)

### Community 48 - "Core Algorithms Docs"
Cohesion: 0.39
Nodes (8): DBSCAN Burst Clustering, Location Assignment Priority, Stay-point Detection, 00 · To Check group, @shooty/core README, core module: cluster (DBSCAN), core module: organize (place per file, groups), core module: track (position at time, stay detection)

### Community 49 - "Core TS Config"
Cohesion: 0.25
Nodes (6): compilerOptions, noEmit, rootDir, types, extends, include

### Community 50 - "Electron Vite Config"
Cohesion: 0.29
Nodes (6): alias, root, electron-vite@^6.0.0, @vitejs/plugin-react@^6.3.1, electron-vite, @vitejs/plugin-react

### Community 51 - "Core Build Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, types, extends, include

### Community 52 - "Tokens Build Config"
Cohesion: 0.29
Nodes (6): compilerOptions, outDir, rootDir, types, extends, include

### Community 53 - "Report Parsing"
Cohesion: 0.47
Nodes (4): parseReport(), parseReportJson(), ReportError, minimal

### Community 54 - "Tokens TS Config"
Cohesion: 0.33
Nodes (5): compilerOptions, noEmit, types, extends, include

### Community 55 - "Main Logging"
Cohesion: 0.90
Nodes (4): file(), log(), logFolder(), prepare()

### Community 56 - "Repository Metadata"
Cohesion: 0.50
Nodes (4): repository, directory, type, url

## Knowledge Gaps
- **34 isolated node(s):** `Release Download Table (mac arm64/x64, win x64/arm64)`, `Shooty`, `Shooty Features`, `Monorepo Project Structure`, `Development Setup (Node 22+, pnpm 10)` (+29 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 407 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `build` connect `Electron Builder Config` to `Desktop Package Metadata`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `organize()` (e.g. with `.addAuto()` and `.addDeclared()`) actually correct?**
  _`organize()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Release Download Table (mac arm64/x64, win x64/arm64)`, `Shooty`, `Shooty Features` to the rest of the system?**
  _34 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Apply & Metadata Writing` be split into smaller, more focused modules?**
  _Cohesion score 0.05420054200542006 - nodes in this community are weakly interconnected._
- **Why does `exiftool-vendored` connect `Apply & Metadata Writing` to `Main Process & IPC`, `Thumbnails & Video`, `Desktop Package Metadata`, `Demo Shoot Generator`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `registerIpc()` (e.g. with `logTile()` and `resizeTile()`) actually correct?**
  _`registerIpc()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `Event Presets & Locales` be split into smaller, more focused modules?**
  _Cohesion score 0.05656565656565657 - nodes in this community are weakly interconnected._