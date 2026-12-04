# Shooty Desktop

Reads your card folders and the `.shooty` reports from the phone, shows where every photo and clip was shot, and moves them into place folders, with full undo.

![Review screen](../../docs/images/desktop-review-en.jpg)

## Run it

Requirements: [Node.js](https://nodejs.org) 22 or newer, and pnpm (`npm install -g pnpm@10`).

```bash
npm install -g pnpm@10
pnpm install
pnpm desktop
```

Run these from the repository root. `pnpm install` also downloads Electron, which takes a minute the first time.

## Try it with a demo shoot

No phone app yet? Generate a fake wedding: two shooters, colourful placeholder photos, a QR sync photo, phone reports and a couple of clips.

```bash
pnpm demo ~/Desktop/shooty-demo
```

This needs ImageMagick (`brew install imagemagick` on macOS, `winget install ImageMagick.ImageMagick` on Windows). ffmpeg is optional, for the clips.

Then, in the app:

1. **First shooter:**
   - *Add folder* → `shooty-demo/Ana`;
   - *Add .shooty report* → `shooty-demo/Ana.shooty`.
2. **Add another shooter:**
   - *Add folder* → `shooty-demo/Mihai`;
   - *Add .shooty report* → `shooty-demo/Mihai.shooty`.
3. **Analyze shoot.** Optionally set *Destination* to `shooty-demo` so both shooters share one tree.
4. **Move files**, look at the result in Finder or Explorer, then try **Undo**.

## How it works

| | |
|---|---|
| `src/main/scan.ts` | Lists media, reads capture time, camera and serial with exiftool |
| `src/main/sync.ts`, `qr.ts` | Finds the photographed Shooty QR codes (ZXing, WebAssembly, loaded from disk) |
| `@shooty/core` `organize()` | Decides the place of every file; runs live in the UI as you change options |
| `src/main/apply.ts` | Moves files and sidecars, writes GPS (embedded or XMP sidecar), journals every step for undo |
| `src/renderer` | React UI, English and Romanian |

### Security and privacy

- **No network.** Every web request is blocked in the main process; the app works offline by design.
- **Locked-down renderer.** It is sandboxed with context isolation and no Node access, and can only act on folders the user picked in a system dialog and files found by the last scan.
- **Safe moves.** Files are never overwritten. Each session writes a journal to `<destination>/.shooty/`, so undo works even after a crash.

## Checks

```bash
pnpm --filter @shooty/desktop test       # unit + end-to-end workflow with real exiftool (needs ImageMagick)
pnpm --filter @shooty/desktop typecheck
pnpm --filter @shooty/desktop build
```

## Packaging

`pnpm --filter @shooty/desktop dist:mac` builds `.dmg` files (Apple chip and Intel) on a Mac, and `dist:win` builds the `.exe` installer on Windows. Pushing a `v*` tag builds both on GitHub Actions and attaches them to a draft release: see [docs/RELEASING.md](../../docs/RELEASING.md).

The icon lives in [`build/`](build/). Signing with paid certificates comes later; until then macOS builds are ad-hoc signed and Windows builds are unsigned.
