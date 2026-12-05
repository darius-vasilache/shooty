# Shooty for iPhone (prototype)

Expo / React Native. Shares `packages/core` with the desktop: the report format, the clock QR,
the profile and its sync, event types, the character and its animation, English and Romanian.

**It looks like your camera.** Pick your main camera in the setup (or later under Cameras) and
the whole app takes after that maker's menus: Canon, Sony, Nikon, Fujifilm and Panasonic each get
their own layout, colours, type and live view (`src/brand/themes.ts`); any other brand wears
Shooty's own look. What the app does is the same in all of them.

**What it does now**
- First start: your name and character, or "I already use Shooty on my computer" (scan its code).
- Pick an event type and press **Start**: places are noted in the background (also in a pocket,
  with "Always" location), until **Stop**.
- **This place** names where you are; **Marker** notes a moment; **Sync a camera** shows the live
  clock QR each camera photographs (the desktop reads it and fixes that camera's clock).
- **Stop** writes a `.shooty` report (with your profile in it) and **Send to the computer** opens
  the share sheet: AirDrop, Files, a cable.
- **Sync with the other device**: show your profile as a QR for the computer, or scan the computer's.

Running it on an iPhone, TestFlight, and EU sideloading (AltStore PAL): see [docs/IOS.md](../../docs/IOS.md).

From the repository's root, on any computer (Windows too):

```bash
pnpm mobile        # starts Expo: scan the QR with the iPhone's camera (Expo Go app) to open it
pnpm mobile:web    # the screens in a browser
```

Expo Go runs the app without Xcode, good for trying the screens and the looks; background location
with the phone in a pocket needs a real build on a Mac (below).

```bash
pnpm --filter @shooty/core build   # the app uses core's build
pnpm --filter @shooty/mobile web    # the screens in a browser (no background location there)
npx expo run:ios --device          # from apps/mobile, on a Mac with Xcode
```
