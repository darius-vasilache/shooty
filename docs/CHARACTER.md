# The pixel character: redrawing it by hand

The little photographer is built from **48 parts**, one PNG each, stacked on the same grid. Redraw any of them in Illustrator (or Aseprite, Photoshop…), save it over the old file, and the app uses yours. The character's colours and every animation keep working, because:

- parts are drawn with a few **key colours** that the app swaps for each character's own (skin, hair, top, trousers);
- parts are drawn **at rest**; the app moves them for breathing, jumping and so on.

![All parts](character-parts.png)

## Where the files are

`apps/desktop/src/renderer/src/character/*.png`

- To start over from the drawing in code: `pnpm --filter @shooty/desktop character:export -- --force` (without `--force`, files that exist are kept).
- See your changes: `pnpm desktop`. The character is on the first screen, the setup and Settings › General › Your character.
- A missing file falls back to the drawing in code.

## The grid

Every file has the same frame, so they stack without lining anything up:

| | |
|---|---|
| Size | **24 × 35 px**, 1 px = 1 cell, transparent background |
| Rows 0–4 | room for jumps and the sleep "z"s: keep empty, except what's meant to reach up there (a bun, a cap, the cinema camera's handle when raised, the z's) |
| Row 5 | the top of the character's frame (the grey line on the sheet) |
| Rows 33–34 | the feet stand on row 33; row 34 is the shadow (drawn by the app) |
| Columns | the figure is centred on 11.5 (columns 11 and 12 are the middle) |

No anti-aliasing: every pixel either fully there or fully transparent. Half-transparent pixels count as there.

## Key colours

Use **these exact values** for anything that should take the character's colours. Any other colour stays as you drew it (ink, camera bodies, glasses frames…).

| Key | Hex | Becomes |
|---|---|---|
| Skin | `#FF00FF` | the chosen skin |
| Skin, shade | `#CC00CC` | skin, a little darker (side of the face, neck, cheeks, closed mouth) |
| Skin, deep | `#990099` | skin, darker still (the smile) |
| Hair | `#00FF00` | the chosen hair colour |
| Hair, light | `#99FF99` | hair, lighter (the buzz cut) |
| Top | `#0000FF` | the chosen top colour |
| Top, shade | `#0000AA` | top, darker (right side, right sleeve) |
| Top, deep | `#000066` | top, darker still (the cap's brim) |
| Trousers | `#FFFF00` | the chosen trousers colour |
| Trousers, shade | `#AAAA00` | trousers, darker (between the legs) |
| Trousers, light | `#FFFF99` | trousers, lighter (the beanie) |
| Trousers, lighter | `#FFFFCC` | trousers, lighter still (the beanie's fold and pompom) |
| Lens glass | `#00FFFF` | blue-grey; white for the instant the shutter fires |
| Rec light | `#FF8000` | red while recording; the camera body's colour when off |

Fixed colours used now (keep or change freely): ink `#141414`, dark grey `#2A2A2A`, grey `#3A3A3A` / `#444444` / `#555555`, phone body `#1C1C1C`, glasses `#B8B8B8`, open mouth `#5A2A2A`, flash `#FFFFFF`, z's `#8C8C8C`.

## Layer order (back to front)

The app stacks the parts in this order; a part only needs to show what's visible at its depth.

1. shadow (drawn by the app)
2. `legs-*`
3. `hair-long-back` (only with long hair)
4. `torso`
5. `arms-*-back` (sleeves that sit behind the camera)
6. `head`
7. `eyes-*`
8. `mouth-*`
9. `hair-*` (front)
10. `acc-*`
11. `camera-*`
12. `arms-*-front` (hands on the camera, raised arms)
13. `flash-*`
14. `z-*`

## The parts

### Body

| File | What it is |
|---|---|
| `legs-stand` | both feet down |
| `legs-stepL` | left foot lifted a pixel (walking) |
| `legs-stepR` | right foot lifted a pixel |
| `torso` | the top, with the neck and collar in skin shade |
| `head` | face and ears in skin; the right side and cheeks in skin shade |

### Face

| File | What it is |
|---|---|
| `eyes-open` | looking at you |
| `eyes-left`, `eyes-right` | looking aside (same eyes, moved) |
| `eyes-down` | looking at the camera's screen (walking) |
| `eyes-closed` | blinking, asleep |
| `eyes-happy` | ^ ^ (cheering) |
| `mouth-neutral` | at rest |
| `mouth-smile` | after a photo, waving, cheering |
| `mouth-open` | yawning |

### Hair (front) and accessories

| File | What it is |
|---|---|
| `hair-short`, `hair-long`, `hair-bun`, `hair-curly`, `hair-buzz` | each style's front, over the head |
| `hair-long-back` | long hair's part behind the shoulders |
| `acc-cap`, `acc-beanie`, `acc-glasses`, `acc-headphones` | drawn over the hair (the cap and beanie may cover it) |

### Arms

Each arm pose has a **front** part (in front of the camera); some also have a **back** part (behind it).

| Pose | Files | When |
|---|---|---|
| hold | `arms-hold-back`, `arms-hold-front` | camera at the chest (rest) |
| low | `arms-low-back`, `arms-low-front` | camera lowered, looking at its screen (walking while files are read) |
| raise | `arms-raise-front` | camera at the eye (taking a picture) |
| cheer | `arms-cheer-front` | both arms up (done) |
| wave | `arms-wave-back`, `arms-wave1-front`, `arms-wave2-front` | right hand waving, two frames |

### Cameras

Three cameras × three positions. Each must fit the hands of the matching arm pose.

| | chest (hold, wave, cheer) | eye (raise) | low (low) |
|---|---|---|---|
| Photo | `camera-dslr-chest` | `camera-dslr-eye` | `camera-dslr-low` |
| Cinema | `camera-cinema-chest` | `camera-cinema-eye` | `camera-cinema-low` |
| Phone | `camera-phone-chest` | `camera-phone-eye` | `camera-phone-low` |

Use `#00FFFF` for the glass that lights up on the shutter and `#FF8000` for the recording light.

### Effects

| File | What it is |
|---|---|
| `flash-chest`, `flash-eye`, `flash-low` | the burst of light, by the camera's position |
| `z-1`, `z-2`, `z-3` | sleep: one, two, three z's rising (each file adds one) |

## How the app moves them

You draw the rest pose only. The app:

- **breathing**: moves everything above the legs down 1 px;
- **jumping**: moves everything up 1–3 px and shrinks the shadow;
- **animations** pick parts: walking alternates `legs-stepL` / `legs-stand` / `legs-stepR` with `arms-low` and `eyes-down`; a photo goes `arms-raise` + `camera-*-eye`, then `flash-eye` for an instant; and so on (see `apps/desktop/src/renderer/src/buddy.ts`).

## In Illustrator

1. New document, **24 × 35 px**, RGB, *Pixel* units; View › *Pixel Preview*; Preferences › Guides & Grid: gridline every **1 px**, subdivisions 1. Turn on *Snap to Pixel*.
2. One artboard per part, named exactly like the file (`hair-short`…), all 24 × 35. Tip: open the PNG from `character/` and trace it on a layer above, so the old position stays visible.
3. Draw with squares of 1 px (the Rectangle tool on the pixel grid, or a pattern of 1 px squares). No strokes, no effects. Use the key colours from the swatches (make a swatch group "Shooty keys" with the 14 values above).
4. Export: File › Export › **Export for Screens** › format **PNG**, scale **1x**, *Background: Transparent*, **Anti-aliasing: None**. Export to `apps/desktop/src/renderer/src/character/`, replacing the old files.
5. `pnpm desktop` and look at the character (Settings › General shows it with every option to click through).

## Adding a new style

A new hair style, accessory or camera needs one more PNG **and** a line in code: its name in `HAIR_STYLES`, `ACCESSORIES` or `CAMERAS` (`apps/desktop/src/renderer/src/avatar.ts`) and in the profile's list (`packages/core/src/profile.ts`), plus its label in the two language files. Add new ones at the **end** of a list: the phone code (`s1h0c1t0p0k0x0`) stores positions in these lists.
