// Writes every part of the pixel character as a PNG into src/renderer/src/character/, from the
// drawing in code: the starting point for redrawing them by hand (docs/CHARACTER.md).
//
//   pnpm --filter @shooty/desktop character:export          (keeps files that already exist)
//   pnpm --filter @shooty/desktop character:export -- --force
//
// Each PNG is the full 24 × 35 frame (5 free rows on top for jumps), transparent, 1 px = 1 cell.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { it } from "vitest";
import { AVATAR_H, AVATAR_TOP, AVATAR_W, PARTS } from "../src/renderer/src/avatar.js";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (bytes: Buffer) => {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};

/** An RGBA image as PNG (no filtering: tiny images). */
function png(width: number, height: number, rgba: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(rgba.subarray(y * width * 4, (y + 1) * width * 4)).copy(raw, y * (width * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

it("exports the character's parts", () => {
  const out = join(__dirname, "..", "src", "renderer", "src", "character");
  mkdirSync(out, { recursive: true });
  const force = process.argv.includes("--force") || process.env.FORCE === "1";
  const H = AVATAR_H + AVATAR_TOP;
  let written = 0;
  for (const [name, pixels] of Object.entries(PARTS)) {
    const file = join(out, `${name}.png`);
    if (existsSync(file) && !force) continue;
    const rgba = new Uint8Array(AVATAR_W * H * 4);
    for (const [x, y, color] of pixels) {
      const row = y + AVATAR_TOP;
      if (x < 0 || x >= AVATAR_W || row < 0 || row >= H) continue;
      const n = Number.parseInt(color.slice(1), 16);
      rgba.set([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255], (row * AVATAR_W + x) * 4);
    }
    writeFileSync(file, png(AVATAR_W, H, rgba));
    written++;
  }
  console.log(`character: ${written} parts written to ${out}`);
});
