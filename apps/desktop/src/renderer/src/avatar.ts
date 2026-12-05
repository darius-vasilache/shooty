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

/** Every pixel of one pose, back to front. Rows may go above 0 (up to -AVATAR_TOP) when jumping. */
export function drawAvatar(o: AvatarOptions, pose: Partial<Pose> = {}): Pixel[] {
  const p: Pose = { ...REST, ...pose };
  const px: Pixel[] = [];
  const rect = (x: number, y: number, w: number, h: number, color: string, dy = 0) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) px.push([x + i, y + j + dy, color]);
  };
  const dot = (x: number, y: number, color: string, dy = 0) => px.push([x, y + dy, color]);

  const skin = SKINS[o.skin] ?? SKINS[1];
  const hair = HAIR_COLORS[o.hairColor] ?? HAIR_COLORS[1];
  const top = TOPS[o.top] ?? TOPS[0];
  const pants = PANTS[o.pants] ?? PANTS[0];
  const legs = -p.lift;
  const b = p.body - p.lift;

  // Shadow on the ground: smaller the higher the jump.
  const shadow = Math.max(4, 10 - p.lift * 2);
  rect(12 - shadow / 2, 29, shadow, 1, "#141414");

  // Legs: a step lifts one foot a pixel.
  const leg = (x: number, up: boolean) => {
    rect(x, 24, 3, up ? 3 : 4, pants, legs);
    rect(x - (x < 12 ? 1 : 0), up ? 27 : 28, 4, 1, "#3a3a3a", legs);
  };
  leg(8, p.legs === "stepL");
  leg(13, p.legs === "stepR");
  rect(10, 24, 1, p.legs === "stepL" ? 3 : 4, shade(pants, 0.8), legs);

  if (o.hair === "long") {
    rect(6, 9, 1, 10, hair, b);
    rect(17, 9, 1, 10, hair, b);
  }

  // Torso.
  rect(7, 17, 10, 7, top, b);
  rect(16, 17, 1, 7, shade(top, 0.78), b);
  rect(11, 17, 2, 1, shade(skin, 0.85), b);
  rect(11, 16, 2, 1, shade(skin, 0.85), b);

  // Arms that stay low are drawn behind the camera; raised ones after it (below).
  const sleeveL = top;
  const sleeveR = shade(top, 0.78);
  if (p.arms === "hold" || p.arms === "low") {
    rect(6, 18, 1, p.arms === "low" ? 5 : 4, sleeveL, b);
    rect(17, 18, 1, p.arms === "low" ? 5 : 4, sleeveR, b);
  }
  if (p.arms === "wave1" || p.arms === "wave2") rect(6, 18, 1, 4, sleeveL, b);

  // Head and face.
  rect(7, 7, 10, 9, skin, b);
  rect(16, 8, 1, 7, shade(skin, 0.88), b);
  dot(8, 13, shade(skin, 0.86), b);
  dot(15, 13, shade(skin, 0.86), b);
  const ink = "#141414";
  switch (p.eyes) {
    case "closed":
      dot(9, 12, ink, b);
      dot(14, 12, ink, b);
      break;
    case "happy":
      for (const x of [8, 13]) {
        dot(x, 12, ink, b);
        dot(x + 1, 11, ink, b);
        dot(x + 2, 12, ink, b);
      }
      break;
    default: {
      const dx = p.eyes === "left" ? -1 : p.eyes === "right" ? 1 : 0;
      const dy = p.eyes === "down" ? 1 : 0;
      for (const x of [9 + dx, 14 + dx]) {
        rect(x, 11 + dy, 1, 2, ink, b);
        dot(x, 11 + dy, "#3a3a3a", b);
      }
    }
  }
  if (p.mouth === "smile") {
    dot(10, 14, shade(skin, 0.7), b);
    dot(13, 14, shade(skin, 0.7), b);
    rect(11, 15, 2, 1, shade(skin, 0.7), b);
  } else if (p.mouth === "open") rect(11, 14, 2, 2, "#5a2a2a", b);
  else rect(11, 14, 2, 1, shade(skin, 0.82), b);

  // Hair.
  const fringe = () => {
    rect(7, 8, 3, 1, hair, b);
    rect(14, 8, 3, 1, hair, b);
  };
  switch (o.hair) {
    case "short":
    case "long":
      rect(7, 5, 10, 3, hair, b);
      rect(6, 7, 1, 4, hair, b);
      rect(17, 7, 1, 4, hair, b);
      fringe();
      break;
    case "bun":
      rect(10, 2, 4, 3, hair, b);
      rect(7, 5, 10, 3, hair, b);
      rect(6, 7, 1, 3, hair, b);
      rect(17, 7, 1, 3, hair, b);
      fringe();
      break;
    case "curly":
      for (const x of [8, 10, 12, 14]) dot(x, 4, hair, b);
      rect(7, 5, 10, 1, hair, b);
      rect(6, 6, 12, 2, hair, b);
      rect(6, 8, 1, 3, hair, b);
      rect(17, 8, 1, 3, hair, b);
      for (let x = 7; x <= 16; x += 2) dot(x, 8, hair, b);
      break;
    case "buzz":
      rect(7, 6, 10, 2, shade(hair, 1.15), b);
      break;
  }

  // Accessory.
  switch (o.accessory) {
    case "cap":
      rect(7, 4, 10, 3, top, b);
      rect(16, 4, 1, 3, shade(top, 0.78), b);
      rect(6, 7, 12, 1, shade(top, 0.7), b);
      dot(11, 3, top, b);
      dot(12, 3, top, b);
      break;
    case "beanie":
      rect(7, 4, 10, 4, shade(pants, 1.25), b);
      rect(7, 7, 10, 1, shade(pants, 1.5), b);
      rect(11, 2, 2, 2, shade(pants, 1.6), b);
      break;
    case "glasses":
      for (const x0 of [8, 13]) {
        rect(x0, 10, 3, 1, "#b8b8b8", b);
        rect(x0, 13, 3, 1, "#b8b8b8", b);
        rect(x0, 11, 1, 2, "#b8b8b8", b);
        rect(x0 + 2, 11, 1, 2, "#b8b8b8", b);
      }
      rect(11, 11, 2, 1, "#b8b8b8", b);
      break;
    case "headphones":
      rect(7, 3, 10, 1, "#3a3a3a", b);
      dot(6, 4, "#3a3a3a", b);
      dot(17, 4, "#3a3a3a", b);
      rect(5, 9, 2, 4, "#2a2a2a", b);
      rect(17, 9, 2, 4, "#2a2a2a", b);
      dot(5, 10, top, b);
      dot(18, 10, top, b);
      break;
  }

  // The camera: at the chest, raised to the eye, or lowered to look at its screen.
  const ay = p.arms === "raise" ? 10 : p.arms === "low" ? 21 : 19;
  const ax = 8;
  const glass = p.flash ? "#ffffff" : "#6f8fbf";
  switch (o.camera) {
    case "dslr":
      rect(ax, ay, 8, 4, "#2a2a2a", b);
      rect(ax + 2, ay - 1, 3, 1, "#2a2a2a", b);
      dot(ax, ay, "#555555", b);
      rect(ax + 2, ay + 1, 4, 3, "#444444", b);
      rect(ax + 3, ay + 2, 2, 1, glass, b);
      if (p.rec) dot(ax + 7, ay, "#ff453a", b);
      break;
    case "cinema":
      rect(ax + 1, ay - 4, 6, 1, "#3a3a3a", b);
      dot(ax + 1, ay - 3, "#3a3a3a", b);
      dot(ax + 6, ay - 3, "#3a3a3a", b);
      rect(ax - 1, ay - 1, 10, 5, "#2a2a2a", b);
      rect(ax + 3, ay, 4, 4, "#444444", b);
      rect(ax + 4, ay + 1, 2, 2, glass, b);
      if (p.rec) dot(ax + 8, ay - 1, "#ff453a", b);
      break;
    case "phone":
      rect(ax + 1, ay - 1, 6, 5, "#1c1c1c", b);
      rect(ax + 2, ay, 2, 2, "#3a3a3a", b);
      dot(ax + 2, ay, p.flash ? "#ffffff" : "#555555", b);
      if (p.rec) dot(ax + 5, ay, "#ff453a", b);
      break;
  }

  // Hands and raised arms, in front.
  switch (p.arms) {
    case "hold":
    case "low":
      rect(7, ay + 2, 1, 2, skin, b);
      rect(16, ay + 2, 1, 2, skin, b);
      break;
    case "raise":
      rect(6, 14, 1, 5, sleeveL, b);
      rect(17, 14, 1, 5, sleeveR, b);
      rect(7, 12, 1, 2, skin, b);
      rect(16, 12, 1, 2, skin, b);
      break;
    case "cheer":
      rect(5, 11, 1, 7, sleeveL, b);
      rect(18, 11, 1, 7, sleeveR, b);
      rect(5, 9, 1, 2, skin, b);
      rect(18, 9, 1, 2, skin, b);
      break;
    case "wave1":
    case "wave2": {
      rect(7, ay + 2, 1, 2, skin, b);
      const out = p.arms === "wave2" ? 1 : 0;
      rect(17 + out, 13, 1, 5, sleeveR, b);
      rect(17 + out, 11, 1, 2, skin, b);
      dot(18 + out, 11, skin, b);
      break;
    }
  }

  // Flash: a short burst of light off the camera's top corner.
  if (p.flash) {
    const fx = 19;
    const fy = ay - 3;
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
      dot(fx + x, fy + y, "#ffffff", b);
  }

  // Sleeping: little "z"s drifting up and to the right.
  if (p.z >= 0) {
    // Big enough for the diagonal to read as a "z" (4 px), growing as they rise.
    const zs: Array<[number, number, number]> = [
      [18, 5, 3],
      [18, 0, 4],
      [20, -5, 4],
    ];
    zs.slice(0, p.z + 1).forEach(([x, y, size]) => {
      rect(x, y, size, 1, "#8c8c8c");
      rect(x, y + size - 1, size, 1, "#8c8c8c");
      for (let i = 1; i < size - 1; i++) dot(x + size - 1 - i, y + i, "#8c8c8c");
    });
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
