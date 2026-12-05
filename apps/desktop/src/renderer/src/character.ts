import { AVATAR_TOP, useDrawnParts } from "./avatar";

/**
 * The character's parts as drawn by hand: every PNG in ./character (see docs/CHARACTER.md)
 * replaces the part of the same name drawn in code. Pixels keep their exact colours; the key
 * colours are swapped for each character's own when it's drawn.
 */
const files = import.meta.glob<string>("./character/*.png", { eager: true, query: "?url", import: "default" });

export async function loadDrawnParts(): Promise<void> {
  const parts: Record<string, Array<[number, number, string]>> = {};
  await Promise.all(
    Object.entries(files).map(async ([path, url]) => {
      const name = path.replace(/^.*\//, "").replace(/\.png$/, "");
      // An <img>, not fetch: the packaged app's pages come from disk (or the PNG is inlined).
      const img = new Image();
      img.src = url;
      await img.decode();
      const bitmap = await createImageBitmap(img);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(bitmap, 0, 0);
      const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      const pixels: Array<[number, number, string]> = [];
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          // Half-transparent pixels count as there (anti-aliasing left on by mistake still works).
          if (data[i + 3]! < 128) continue;
          const hex = `#${[data[i]!, data[i + 1]!, data[i + 2]!].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
          // The file's top rows are the room for jumps: row AVATAR_TOP is the figure's row 0.
          pixels.push([x, y - AVATAR_TOP, hex]);
        }
      parts[name] = pixels;
    }),
  );
  useDrawnParts(parts);
}
