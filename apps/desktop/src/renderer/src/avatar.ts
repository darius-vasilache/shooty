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

export interface Frame {
  /** 0 or 1: the body breathes up and down a pixel. */
  bob: number;
  blink: boolean;
  /** The shutter: the lens lights up and the flash fires. */
  flash: boolean;
  /** The red recording light. */
  rec: boolean;
}

type Pixel = [x: number, y: number, color: string];

/** A colour made darker (amount < 1) or lighter (> 1). */
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 1 ? v * amount : v + (255 - v) * (amount - 1))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, "0")).join("")}`;
}

/** Every pixel of one frame, back to front. */
export function drawAvatar(o: AvatarOptions, f: Frame): Pixel[] {
  const px: Pixel[] = [];
  const rect = (x: number, y: number, w: number, h: number, color: string, dy = 0) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) px.push([x + i, y + j + dy, color]);
  };
  const dot = (x: number, y: number, color: string, dy = 0) => px.push([x, y + dy, color]);

  const skin = SKINS[o.skin] ?? SKINS[1];
  const hair = HAIR_COLORS[o.hairColor] ?? HAIR_COLORS[1];
  const top = TOPS[o.top] ?? TOPS[0];
  const pants = PANTS[o.pants] ?? PANTS[0];
  const b = f.bob;

  // Ground shadow, legs and shoes stay put; everything above breathes.
  rect(7, 29, 10, 1, "#141414");
  rect(8, 24, 3, 4, pants);
  rect(13, 24, 3, 4, pants);
  rect(10, 24, 1, 4, shade(pants, 0.8));
  rect(7, 28, 4, 1, "#3a3a3a");
  rect(13, 28, 4, 1, "#3a3a3a");

  // Long hair falls behind the shoulders.
  if (o.hair === "long") {
    rect(6, 9, 1, 10, hair, b);
    rect(17, 9, 1, 10, hair, b);
  }

  // Torso, collar, arms.
  rect(7, 17, 10, 7, top, b);
  rect(16, 17, 1, 7, shade(top, 0.78), b);
  rect(11, 17, 2, 1, shade(skin, 0.85), b);
  rect(6, 18, 1, 4, top, b);
  rect(17, 18, 1, 4, shade(top, 0.78), b);
  rect(11, 16, 2, 1, shade(skin, 0.85), b);

  // Head.
  rect(7, 7, 10, 9, skin, b);
  rect(16, 8, 1, 7, shade(skin, 0.88), b);
  dot(8, 13, shade(skin, 0.86), b);
  dot(15, 13, shade(skin, 0.86), b);
  rect(11, 14, 2, 1, shade(skin, 0.82), b);
  // Eyes (a line when blinking).
  if (f.blink) {
    rect(9, 12, 1, 1, "#141414", b);
    rect(14, 12, 1, 1, "#141414", b);
  } else {
    rect(9, 11, 1, 2, "#141414", b);
    rect(14, 11, 1, 2, "#141414", b);
    dot(9, 11, "#3a3a3a", b);
    dot(14, 11, "#3a3a3a", b);
  }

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

  // The camera, held in front, and the hands around it.
  const glass = f.flash ? "#ffffff" : "#6f8fbf";
  switch (o.camera) {
    case "dslr":
      rect(8, 19, 8, 4, "#2a2a2a", b);
      rect(10, 18, 3, 1, "#2a2a2a", b);
      dot(8, 19, "#555555", b);
      rect(10, 20, 4, 3, "#444444", b);
      rect(11, 21, 2, 1, glass, b);
      if (f.rec) dot(15, 19, "#ff453a", b);
      break;
    case "cinema":
      rect(9, 15, 6, 1, "#3a3a3a", b);
      dot(9, 16, "#3a3a3a", b);
      dot(14, 16, "#3a3a3a", b);
      rect(7, 18, 10, 5, "#2a2a2a", b);
      rect(11, 19, 4, 4, "#444444", b);
      rect(12, 20, 2, 2, glass, b);
      if (f.rec) dot(16, 18, "#ff453a", b);
      break;
    case "phone":
      rect(9, 18, 6, 5, "#1c1c1c", b);
      rect(10, 19, 2, 2, "#3a3a3a", b);
      dot(10, 19, f.flash ? "#ffffff" : "#555555", b);
      if (f.rec) dot(13, 19, "#ff453a", b);
      break;
  }
  rect(7, 21, 1, 2, skin, b);
  rect(16, 21, 1, 2, skin, b);

  // Flash: a short burst of light off the camera's top corner.
  if (f.flash) {
    for (const [x, y] of [
      [19, 16],
      [20, 15],
      [21, 14],
      [19, 14],
      [21, 16],
      [20, 17],
      [22, 15],
      [18, 15],
    ] as const)
      dot(x, y, "#ffffff", b);
  }
  return px;
}

/** A short code for the phone: "s1h0c1t0p0k0x0" → the same character there. */
export function encodeAvatar(o: AvatarOptions): string {
  return `s${o.skin}h${HAIR_STYLES.indexOf(o.hair)}c${o.hairColor}t${o.top}p${o.pants}k${CAMERAS.indexOf(o.camera)}x${ACCESSORIES.indexOf(o.accessory)}`;
}

export function decodeAvatar(code: string): AvatarOptions | null {
  const m = /^s(\d)h(\d)c(\d)t(\d)p(\d)k(\d)x(\d)$/.exec(code.trim());
  if (!m) return null;
  const [s, h, c, t, p, k, x] = m.slice(1).map(Number) as [number, number, number, number, number, number, number];
  const hair = HAIR_STYLES[h];
  const camera = CAMERAS[k];
  const accessory = ACCESSORIES[x];
  if (!hair || !camera || !accessory || !SKINS[s] || !HAIR_COLORS[c] || !TOPS[t] || !PANTS[p]) return null;
  return { skin: s, hair, hairColor: c, top: t, pants: p, camera, accessory };
}

export function randomAvatar(): AvatarOptions {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
  const index = (list: readonly unknown[]) => Math.floor(Math.random() * list.length);
  return { skin: index(SKINS), hair: pick(HAIR_STYLES), hairColor: index(HAIR_COLORS), top: index(TOPS), pants: index(PANTS), camera: pick(CAMERAS), accessory: pick(ACCESSORIES) };
}
