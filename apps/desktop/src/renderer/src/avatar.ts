import type { AvatarOptions } from "../../shared/types.js";

/**
 * Shooty's little photographer, drawn in code on a 24 × 30 pixel grid: each part (hair,
 * clothes, camera, accessory) is a layer of rectangles, so every choice combines with every
 * other. The same options travel as a short code (`encodeAvatar`) so the phone app can show
 * the same character.
 */

export const AVATAR_W = 24;
export const AVATAR_H = 30;

export const SKINS = ["#f6d7c3", "#eac0a0", "#c99470", "#a06b4b", "#6e4630"] as const;
export const HAIR_COLORS = ["#1a1a1a", "#4a2e1e", "#8a5a2b", "#d9b26f", "#b8b8b8", "#ff453a", "#3e63dd"] as const;
export const TOPS = ["#ff453a", "#2a2a2a", "#f2f2f2", "#3e63dd", "#46a758", "#f5d90a", "#8e4ec6", "#ff8c42"] as const;
export const PANTS = ["#1d2233", "#2b2b2b", "#5b5b5b", "#6b4f2a"] as const;
export const HAIR_STYLES = ["short", "long", "bun", "curly", "buzz"] as const;
export const CAMERAS = ["dslr", "cinema", "phone"] as const;
export const ACCESSORIES = ["none", "cap", "beanie", "glasses", "headphones"] as const;

export const DEFAULT_AVATAR: AvatarOptions = { skin: 1, hair: "short", hairColor: 1, top: 0, pants: 0, camera: "dslr", accessory: "none" };

/**
 * One drawing of the character. Animations are sequences of poses; every part is drawn from
 * the pose and the character's own options, so any look moves the same way.
 */
export interface Pose {
  /** Breathing: everything above the legs sinks this many pixels (0 or 1). */
  body: number;
  /** Jumping: the whole figure rises this many pixels; the shadow shrinks. */
  lift: number;
  legs: "stand" | "stepL" | "stepR";
  /** hold: camera at the chest · raise: at the eye · low: looking at its screen · cheer: arms up · wave1/2: right hand waving. */
  arms: "hold" | "raise" | "low" | "cheer" | "wave1" | "wave2";
  eyes: "open" | "closed" | "happy" | "left" | "right" | "down";
  mouth: "neutral" | "smile" | "open";
  /** The shutter: the lens lights up and the flash fires. */
  flash: boolean;
  /** The red recording light. */
  rec: boolean;
  /** Sleeping: which of the rising "z"s show (0–2), or -1 for none. */
  z: number;
}

export const REST: Pose = { body: 0, lift: 0, legs: "stand", arms: "hold", eyes: "open", mouth: "neutral", flash: false, rec: true, z: -1 };

/** Rows above the figure kept free for jumps and sleep "z"s. */
export const AVATAR_TOP = 5;

type Pixel = [x: number, y: number, color: string];

/** A colour made darker (amount < 1) or lighter (> 1). */
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 1 ? v * amount : v + (255 - v) * (amount - 1))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, "0")).join("")}`;
}

// ----------------------------------------------------------------------------- parts

/**
 * Key colours: parts are drawn with these, and each character's own colours replace them.
 * An artist redrawing a part keeps to these exact values for anything that takes the
 * character's colours; any other colour stays as drawn. See docs/CHARACTER.md.
 */
export const KEY = {
  skin: "#ff00ff",
  skinShade: "#cc00cc",
  skinDeep: "#990099",
  hair: "#00ff00",
  hairLight: "#99ff99",
  top: "#0000ff",
  topShade: "#0000aa",
  topDeep: "#000066",
  pants: "#ffff00",
  pantsShade: "#aaaa00",
  pantsLight: "#ffff99",
  pantsLighter: "#ffffcc",
  /** The lens glass: lights up white on the shutter. */
  glass: "#00ffff",
  /** The red recording light: off shows the camera body. */
  rec: "#ff8000",
} as const;

const INK = "#141414";

type Draw = { rect(x: number, y: number, w: number, h: number, color: string): void; dot(x: number, y: number, color: string): void };

function part(build: (d: Draw) => void): Pixel[] {
  const px: Pixel[] = [];
  build({
    rect: (x, y, w, h, color) => {
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) px.push([x + i, y + j, color]);
    },
    dot: (x, y, color) => px.push([x, y, color]),
  });
  return px;
}

const CAMERA_Y = { chest: 19, eye: 10, low: 21 } as const;
type CameraPosition = keyof typeof CAMERA_Y;

function cameraPart(type: (typeof CAMERAS)[number], at: CameraPosition): Pixel[] {
  const ax = 8;
  const ay = CAMERA_Y[at];
  return part(({ rect, dot }) => {
    switch (type) {
      case "dslr":
        rect(ax, ay, 8, 4, "#2a2a2a");
        rect(ax + 2, ay - 1, 3, 1, "#2a2a2a");
        dot(ax, ay, "#555555");
        rect(ax + 2, ay + 1, 4, 3, "#444444");
        rect(ax + 3, ay + 2, 2, 1, KEY.glass);
        dot(ax + 7, ay, KEY.rec);
        break;
      case "cinema":
        rect(ax + 1, ay - 4, 6, 1, "#3a3a3a");
        dot(ax + 1, ay - 3, "#3a3a3a");
        dot(ax + 6, ay - 3, "#3a3a3a");
        rect(ax - 1, ay - 1, 10, 5, "#2a2a2a");
        rect(ax + 3, ay, 4, 4, "#444444");
        rect(ax + 4, ay + 1, 2, 2, KEY.glass);
        dot(ax + 8, ay - 1, KEY.rec);
        break;
      case "phone":
        rect(ax + 1, ay - 1, 6, 5, "#1c1c1c");
        rect(ax + 2, ay, 2, 2, "#3a3a3a");
        dot(ax + 2, ay, KEY.glass);
        dot(ax + 5, ay, KEY.rec);
        break;
    }
  });
}

/**
 * Every part, by file name (docs/CHARACTER.md lists them). Drawn at rest, in the full
 * 24 × 30 frame: the code moves them for breathing and jumps.
 */
export const PARTS: Record<string, Pixel[]> = {
  "legs-stand": part(({ rect }) => {
    rect(8, 24, 3, 4, KEY.pants);
    rect(7, 28, 4, 1, "#3a3a3a");
    rect(13, 24, 3, 4, KEY.pants);
    rect(13, 28, 4, 1, "#3a3a3a");
    rect(10, 24, 1, 4, KEY.pantsShade);
  }),
  "legs-stepL": part(({ rect }) => {
    rect(8, 24, 3, 3, KEY.pants);
    rect(7, 27, 4, 1, "#3a3a3a");
    rect(13, 24, 3, 4, KEY.pants);
    rect(13, 28, 4, 1, "#3a3a3a");
    rect(10, 24, 1, 3, KEY.pantsShade);
  }),
  "legs-stepR": part(({ rect }) => {
    rect(8, 24, 3, 4, KEY.pants);
    rect(7, 28, 4, 1, "#3a3a3a");
    rect(13, 24, 3, 3, KEY.pants);
    rect(13, 27, 4, 1, "#3a3a3a");
    rect(10, 24, 1, 4, KEY.pantsShade);
  }),
  "hair-long-back": part(({ rect }) => {
    rect(6, 9, 1, 10, KEY.hair);
    rect(17, 9, 1, 10, KEY.hair);
  }),
  torso: part(({ rect }) => {
    rect(7, 17, 10, 7, KEY.top);
    rect(16, 17, 1, 7, KEY.topShade);
    rect(11, 17, 2, 1, KEY.skinShade);
    rect(11, 16, 2, 1, KEY.skinShade);
  }),
  "arms-hold-back": part(({ rect }) => {
    rect(6, 18, 1, 4, KEY.top);
    rect(17, 18, 1, 4, KEY.topShade);
  }),
  "arms-low-back": part(({ rect }) => {
    rect(6, 18, 1, 5, KEY.top);
    rect(17, 18, 1, 5, KEY.topShade);
  }),
  "arms-wave-back": part(({ rect }) => rect(6, 18, 1, 4, KEY.top)),
  head: part(({ rect, dot }) => {
    rect(7, 7, 10, 9, KEY.skin);
    rect(16, 8, 1, 7, KEY.skinShade);
    dot(8, 13, KEY.skinShade);
    dot(15, 13, KEY.skinShade);
  }),
  "eyes-open": part(({ rect, dot }) => {
    for (const x of [9, 14]) {
      rect(x, 11, 1, 2, INK);
      dot(x, 11, "#3a3a3a");
    }
  }),
  "eyes-left": part(({ rect, dot }) => {
    for (const x of [8, 13]) {
      rect(x, 11, 1, 2, INK);
      dot(x, 11, "#3a3a3a");
    }
  }),
  "eyes-right": part(({ rect, dot }) => {
    for (const x of [10, 15]) {
      rect(x, 11, 1, 2, INK);
      dot(x, 11, "#3a3a3a");
    }
  }),
  "eyes-down": part(({ rect, dot }) => {
    for (const x of [9, 14]) {
      rect(x, 12, 1, 2, INK);
      dot(x, 12, "#3a3a3a");
    }
  }),
  "eyes-closed": part(({ dot }) => {
    dot(9, 12, INK);
    dot(14, 12, INK);
  }),
  "eyes-happy": part(({ dot }) => {
    for (const x of [8, 13]) {
      dot(x, 12, INK);
      dot(x + 1, 11, INK);
      dot(x + 2, 12, INK);
    }
  }),
  "mouth-neutral": part(({ rect }) => rect(11, 14, 2, 1, KEY.skinShade)),
  "mouth-smile": part(({ rect, dot }) => {
    dot(10, 14, KEY.skinDeep);
    dot(13, 14, KEY.skinDeep);
    rect(11, 15, 2, 1, KEY.skinDeep);
  }),
  "mouth-open": part(({ rect }) => rect(11, 14, 2, 2, "#5a2a2a")),
  "hair-short": part(({ rect }) => {
    rect(7, 5, 10, 3, KEY.hair);
    rect(6, 7, 1, 4, KEY.hair);
    rect(17, 7, 1, 4, KEY.hair);
    rect(7, 8, 3, 1, KEY.hair);
    rect(14, 8, 3, 1, KEY.hair);
  }),
  "hair-long": part(({ rect }) => {
    rect(7, 5, 10, 3, KEY.hair);
    rect(6, 7, 1, 4, KEY.hair);
    rect(17, 7, 1, 4, KEY.hair);
    rect(7, 8, 3, 1, KEY.hair);
    rect(14, 8, 3, 1, KEY.hair);
  }),
  "hair-bun": part(({ rect }) => {
    rect(10, 2, 4, 3, KEY.hair);
    rect(7, 5, 10, 3, KEY.hair);
    rect(6, 7, 1, 3, KEY.hair);
    rect(17, 7, 1, 3, KEY.hair);
    rect(7, 8, 3, 1, KEY.hair);
    rect(14, 8, 3, 1, KEY.hair);
  }),
  "hair-curly": part(({ rect, dot }) => {
    for (const x of [8, 10, 12, 14]) dot(x, 4, KEY.hair);
    rect(7, 5, 10, 1, KEY.hair);
    rect(6, 6, 12, 2, KEY.hair);
    rect(6, 8, 1, 3, KEY.hair);
    rect(17, 8, 1, 3, KEY.hair);
    for (let x = 7; x <= 16; x += 2) dot(x, 8, KEY.hair);
  }),
  "hair-buzz": part(({ rect }) => rect(7, 6, 10, 2, KEY.hairLight)),
  "acc-cap": part(({ rect, dot }) => {
    rect(7, 4, 10, 3, KEY.top);
    rect(16, 4, 1, 3, KEY.topShade);
    rect(6, 7, 12, 1, KEY.topDeep);
    dot(11, 3, KEY.top);
    dot(12, 3, KEY.top);
  }),
  "acc-beanie": part(({ rect }) => {
    rect(7, 4, 10, 4, KEY.pantsLight);
    rect(7, 7, 10, 1, KEY.pantsLighter);
    rect(11, 2, 2, 2, KEY.pantsLighter);
  }),
  "acc-glasses": part(({ rect }) => {
    for (const x0 of [8, 13]) {
      rect(x0, 10, 3, 1, "#b8b8b8");
      rect(x0, 13, 3, 1, "#b8b8b8");
      rect(x0, 11, 1, 2, "#b8b8b8");
      rect(x0 + 2, 11, 1, 2, "#b8b8b8");
    }
    rect(11, 11, 2, 1, "#b8b8b8");
  }),
  "acc-headphones": part(({ rect, dot }) => {
    rect(7, 3, 10, 1, "#3a3a3a");
    dot(6, 4, "#3a3a3a");
    dot(17, 4, "#3a3a3a");
    rect(5, 9, 2, 4, "#2a2a2a");
    rect(17, 9, 2, 4, "#2a2a2a");
    dot(5, 10, KEY.top);
    dot(18, 10, KEY.top);
  }),
  ...Object.fromEntries(CAMERAS.flatMap((type) => (Object.keys(CAMERA_Y) as CameraPosition[]).map((at) => [`camera-${type}-${at}`, cameraPart(type, at)]))),
  "arms-hold-front": part(({ rect }) => {
    rect(7, 21, 1, 2, KEY.skin);
    rect(16, 21, 1, 2, KEY.skin);
  }),
  "arms-low-front": part(({ rect }) => {
    rect(7, 23, 1, 2, KEY.skin);
    rect(16, 23, 1, 2, KEY.skin);
  }),
  "arms-raise-front": part(({ rect }) => {
    rect(6, 14, 1, 5, KEY.top);
    rect(17, 14, 1, 5, KEY.topShade);
    rect(7, 12, 1, 2, KEY.skin);
    rect(16, 12, 1, 2, KEY.skin);
  }),
  "arms-cheer-front": part(({ rect }) => {
    rect(5, 11, 1, 7, KEY.top);
    rect(18, 11, 1, 7, KEY.topShade);
    rect(5, 9, 1, 2, KEY.skin);
    rect(18, 9, 1, 2, KEY.skin);
  }),
  "arms-wave1-front": part(({ rect, dot }) => {
    rect(7, 21, 1, 2, KEY.skin);
    rect(17, 13, 1, 5, KEY.topShade);
    rect(17, 11, 1, 2, KEY.skin);
    dot(18, 11, KEY.skin);
  }),
  "arms-wave2-front": part(({ rect, dot }) => {
    rect(7, 21, 1, 2, KEY.skin);
    rect(18, 13, 1, 5, KEY.topShade);
    rect(18, 11, 1, 2, KEY.skin);
    dot(19, 11, KEY.skin);
  }),
  ...Object.fromEntries(
    (Object.keys(CAMERA_Y) as CameraPosition[]).map((at) => [
      `flash-${at}`,
      part(({ dot }) => {
        const fy = CAMERA_Y[at] - 3;
        for (const [x, y] of [
          [0, 1],
          [1, 0],
          [2, -1],
          [0, -1],
          [2, 1],
          [1, 2],
          [3, 0],
          [-1, 0],
        ] as const)
          dot(19 + x, fy + y, "#ffffff");
      }),
    ]),
  ),
  ...Object.fromEntries(
    [
      [18, 5, 3],
      [18, 0, 4],
      [20, -5, 4],
    ].map(([x, y, size], i) => [
      `z-${i + 1}`,
      part(({ rect, dot }) => {
        rect(x!, y!, size!, 1, "#8c8c8c");
        rect(x!, y! + size! - 1, size!, 1, "#8c8c8c");
        for (let k = 1; k < size! - 1; k++) dot(x! + size! - 1 - k, y! + k, "#8c8c8c");
      }),
    ]),
  ),
};

/** Parts redrawn by an artist (PNG files), used instead of the ones drawn here. */
let drawn: Record<string, Pixel[]> = {};
export function useDrawnParts(parts: Record<string, Pixel[]>): void {
  drawn = parts;
}
const partOf = (name: string): Pixel[] => drawn[name] ?? PARTS[name] ?? [];

/** The parts of a pose, back to front, with how far each moves: "body" parts breathe and jump, "legs" only jump. */
export function partsFor(o: AvatarOptions, p: Pose): Array<[name: string, moves: "body" | "legs" | "none"]> {
  const camAt: CameraPosition = p.arms === "raise" ? "eye" : p.arms === "low" ? "low" : "chest";
  const armsBack = p.arms === "hold" ? "arms-hold-back" : p.arms === "low" ? "arms-low-back" : p.arms === "wave1" || p.arms === "wave2" ? "arms-wave-back" : null;
  const list: Array<[string, "body" | "legs" | "none"]> = [[`legs-${p.legs}`, "legs"]];
  if (o.hair === "long") list.push(["hair-long-back", "body"]);
  list.push(["torso", "body"]);
  if (armsBack) list.push([armsBack, "body"]);
  list.push(["head", "body"], [`eyes-${p.eyes}`, "body"], [`mouth-${p.mouth}`, "body"]);
  list.push([`hair-${o.hair}`, "body"]);
  if (o.accessory !== "none") list.push([`acc-${o.accessory}`, "body"]);
  list.push([`camera-${o.camera}-${camAt}`, "body"], [`arms-${p.arms}-front`, "body"]);
  if (p.flash) list.push([`flash-${camAt}`, "body"]);
  for (let i = 0; i <= p.z && i < 3; i++) list.push([`z-${i + 1}`, "none"]);
  return list;
}

/** Key colour → this character's colour. */
function palette(o: AvatarOptions, p: Pose): Record<string, string> {
  const skin = SKINS[o.skin] ?? SKINS[1];
  const hair = HAIR_COLORS[o.hairColor] ?? HAIR_COLORS[1];
  const top = TOPS[o.top] ?? TOPS[0];
  const pants = PANTS[o.pants] ?? PANTS[0];
  return {
    [KEY.skin]: skin,
    [KEY.skinShade]: shade(skin, 0.86),
    [KEY.skinDeep]: shade(skin, 0.7),
    [KEY.hair]: hair,
    [KEY.hairLight]: shade(hair, 1.15),
    [KEY.top]: top,
    [KEY.topShade]: shade(top, 0.78),
    [KEY.topDeep]: shade(top, 0.7),
    [KEY.pants]: pants,
    [KEY.pantsShade]: shade(pants, 0.8),
    [KEY.pantsLight]: shade(pants, 1.25),
    [KEY.pantsLighter]: shade(pants, 1.55),
    [KEY.glass]: p.flash ? "#ffffff" : "#6f8fbf",
    [KEY.rec]: p.rec ? "#ff453a" : o.camera === "phone" ? "#1c1c1c" : "#2a2a2a",
  };
}

/** Every pixel of one pose, back to front. Rows may go above 0 (up to -AVATAR_TOP) when jumping. */
export function drawAvatar(o: AvatarOptions, pose: Partial<Pose> = {}): Pixel[] {
  const p: Pose = { ...REST, ...pose };
  const colors = palette(o, p);
  const px: Pixel[] = [];
  // The shadow stays on the ground and shrinks with the jump.
  const shadow = Math.max(4, 10 - p.lift * 2);
  for (let i = 0; i < shadow; i++) px.push([12 - shadow / 2 + i, 29, "#141414"]);
  for (const [name, moves] of partsFor(o, p)) {
    const dy = moves === "body" ? p.body - p.lift : moves === "legs" ? -p.lift : 0;
    for (const [x, y, c] of partOf(name)) px.push([x, y + dy, colors[c] ?? c]);
  }
  return px;
}

/** The phone code lives in core (it's part of the profile both devices share). */
export { decodeAvatar, encodeAvatar } from "@shooty/core";

export function randomAvatar(): AvatarOptions {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
  const index = (list: readonly unknown[]) => Math.floor(Math.random() * list.length);
  return { skin: index(SKINS), hair: pick(HAIR_STYLES), hairColor: index(HAIR_COLORS), top: index(TOPS), pants: index(PANTS), camera: pick(CAMERAS), accessory: pick(ACCESSORIES) };
}
