# Shooty: notes for AI agents (and people) working on this repo

Read this first, then `docs/HANDOFF.md` (the full state of the project, decisions and why) and
`docs/TODO.md` (what's done, what's next, and the owner's "To verify" list).

## The project in one paragraph
Shooty is an offline, privacy-first tool for photographers and videographers. The **phone app**
notes where you are during a shoot and shows a live clock QR that each camera photographs; the
**desktop app** reads the card folders and the phone's `.shooty` report, groups every photo and
clip by place, lets you review, and moves the files (with undo). No accounts, no servers: the only
network use is map region downloads and update checks, both on demand.

## Layout (pnpm monorepo)
- `packages/core`: shared TypeScript (zod schemas, report format, clock sync QR, grouping
  `organize`, profile + sync, event types `presets`, i18n EN/RO catalogs, the pixel character
  `avatar.ts` + state machine `buddy.ts`). Tests with Vitest. Built with `tsc` to `dist/`.
- `apps/desktop`: Electron 45 + electron-vite + React 19. `src/main` (Node side: scan, ExifTool,
  previews cache, maps/PMTiles, apply/undo journal, updates, add-ons), `src/preload`,
  `src/renderer/src` (UI), `src/shared/types.ts` (IPC types).
- `apps/mobile`: Expo SDK 58 / React Native 0.88 (iPhone first, Android configured).
- `plugins/`: editing-program add-ons, each its own version: `resolve/` (Lua script),
  `lightroom/` (Lightroom Classic plugin), `shared/json.lua`. Shipped inside the desktop app.
- `docs/`: SPEC, TODO, HANDOFF, RELEASING, IOS, ANDROID, PHONE-LOOKS, CHARACTER.

## Commands
```bash
pnpm install
pnpm typecheck && pnpm test && pnpm build   # what CI runs
pnpm desktop                                 # run the desktop app (dev)
pnpm mobile                                  # Expo dev server (Expo Go on the phone)
pnpm mobile:web                              # phone screens in a browser
pnpm --filter @shooty/desktop dist:win       # local installer
```
The phone app uses core's **build** at runtime (`pnpm --filter @shooty/core build`, done by
`pnpm mobile`); typecheck uses core's source through `tsconfig` paths.

## Rules that matter
- **Talk to the owner in Romanian.** Code, comments, commits and docs in English. The UI is English
  and Romanian: every user-facing string goes in **both** `packages/core/src/i18n/en.ts` and
  `ro.ts` (same keys; Romanian plurals have `one` / `few` / `other`). Romanian diacritics: ă â î ș ț.
- **Keep `docs/TODO.md` › "To verify by the owner" up to date**: anything built but not yet confirmed
  by the owner on his Windows PC / Mac / iPhone goes there. Tick only what he confirms.
- Desktop look ("variant A"): black, Michroma for display, Tiny5 for short labels / numbers, Inter
  for reading text, Rec red `#FF453A` only for the main action and warnings, no cards, no
  decorative gradients, square corners. Spacing scale 4/8/12/16/24/32/48 (`--space-1..7`); section
  actions stacked vertically so they don't move between languages. Follow the Vercel Web
  Interface Guidelines. Never use native `<select>`.
- Phone look: dresses like the **main camera** (`mainBrandOf(profile)`: the profile's `mainBrand`, else the first brand): Canon, Sony, Nikon,
  Fujifilm, Panasonic each have their own menu structure, but **tabs are always at the bottom and
  the main action fixed above them** (the owner asked for that consistency). Our own drawings only:
  no makers' logos, artwork or fonts. See `docs/PHONE-LOOKS.md`.
- Comments say *why*, in plain sentences. Prefer small, well-named functions; tests for logic in
  core / main.
- Paths: on Windows and macOS compare folders **case-insensitively** (`samePath` in
  `apps/desktop/src/main/storage.ts`); the owner hit "A folder can't move inside itself" (logs vs Logs).
- Never put model names in commits or code. Commits end with the attribution lines the session gives.

## Gotchas (each cost time once)
- Renderer files imported by tests need explicit `.js` in relative imports (node16 resolution).
- Core must not use DOM types (TextEncoder etc. go through `globalThis` casts).
- Main is an ESM bundle: CJS deps with getters need `mod.default?.x` (electron-updater).
- Electron downloads its binary on first `require`; tests run `electron:ensure` first, otherwise
  parallel test files race unpacking it ("File exists") in CI.
- Mobile: Metro must **not** use tsconfig paths (`experiments.tsconfigPaths: false` in app.json),
  or it loads core's TS source and fails on `.js` imports.
- Mobile: check `requireOptionalNativeModule(...)` **before** requiring a native-only package
  (expo-widgets, expo-glass-effect): in Expo Go a missing native module is reported as an uncaught
  error in development even inside try/catch.
- Mobile Live Activity layouts (`src/liveActivity.tsx`) are functions with the `"widget"` directive:
  babel turns them into a string run inside the widget extension; they may use only their props and
  `@expo/ui/swift-ui` components. They need a real build (not Expo Go) and an **App Group**
  (`group.app.shooty.mobile`), which a free Apple ID can't sign.
- This cloud session's proxy refused **tag pushes**: the owner pushes release tags himself.
- Branches: each cloud session works on its own `claude/…` branch, started from the newest one
  (`claude/happy-wozniak-hlkf00`, then `claude/modest-hopper-wtn67g`). `main` only has PR #1 and is
  far behind: merge only when the owner asks. Add-on branches: `plugin/resolve`,
  `plugin/lightroom`. No PRs unless asked.
