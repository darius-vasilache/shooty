import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openPreviewCache, previewKey } from "../src/main/previews.js";

const dirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "shooty-previews-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const jpeg = (size: number, fill = 1) => new Uint8Array(size).fill(fill);
const file = { fileName: "C88A3560.MP4", sizeBytes: 123_456_789, modified: "2026:06:14 13:49:02+03:00" };

describe("preview cache", () => {
  it("knows a file by name, size and modified time, wherever it sits", () => {
    expect(previewKey(file)).toBe(previewKey({ ...file, fileName: "c88a3560.mp4" }));
    expect(previewKey(file)).not.toBe(previewKey({ ...file, sizeBytes: file.sizeBytes + 1 }));
    expect(previewKey(file)).not.toBe(previewKey({ ...file, modified: "2026:06:14 13:49:03+03:00" }));
    expect(previewKey(file)).toMatch(/^[0-9a-f]{32}$/);
  });

  it("keeps previews and what was learned from them between runs", async () => {
    const dir = tempDir();
    const first = await openPreviewCache(dir, { limitBytes: null });
    await first.put(previewKey(file), jpeg(1000), "canon-log3");
    await first.flush();

    const again = await openPreviewCache(dir, { limitBytes: null });
    const hit = await again.get(previewKey(file));
    expect(hit?.jpeg.length).toBe(1000);
    expect(hit?.log).toBe("canon-log3");
    expect(again.stats()).toMatchObject({ bytes: 1000, count: 1 });
  });

  it("remembers a tile made from the camera's small thumbnail until it's drawn again", async () => {
    const dir = tempDir();
    const cache = await openPreviewCache(dir, { limitBytes: null });
    await cache.put(previewKey(file), jpeg(300), undefined, true);
    await cache.flush();
    const again = await openPreviewCache(dir, { limitBytes: null });
    expect((await again.get(previewKey(file)))?.soft).toBe(true);
    await again.put(previewKey(file), jpeg(900));
    expect((await again.get(previewKey(file)))?.soft).toBeUndefined();
  });

  it("rebuilds its index from the files when the index is lost", async () => {
    const dir = tempDir();
    const cache = await openPreviewCache(dir, { limitBytes: null });
    await cache.put(previewKey(file), jpeg(500));
    await cache.flush();
    rmSync(join(dir, "index.json"));
    const reopened = await openPreviewCache(dir, { limitBytes: null });
    expect(reopened.stats()).toMatchObject({ bytes: 500, count: 1 });
  });

  it("removes the least recently used previews past the limit", async () => {
    const cache = await openPreviewCache(tempDir(), { limitBytes: 3000 });
    const keys = ["a", "b", "c", "d"].map((n) => previewKey({ fileName: n, sizeBytes: 1 }));
    await cache.put(keys[0]!, jpeg(1000));
    await new Promise((r) => setTimeout(r, 5));
    await cache.put(keys[1]!, jpeg(1000));
    await new Promise((r) => setTimeout(r, 5));
    await cache.put(keys[2]!, jpeg(1000));
    await new Promise((r) => setTimeout(r, 5));
    // Seeing "a" again makes "b" the oldest.
    expect(await cache.get(keys[0]!)).not.toBeNull();
    await cache.put(keys[3]!, jpeg(1000));
    expect(cache.stats().bytes).toBeLessThanOrEqual(2700);
    expect(await cache.get(keys[1]!)).toBeNull();
    expect(await cache.get(keys[0]!)).not.toBeNull();
    expect(await cache.get(keys[3]!)).not.toBeNull();
  });

  it("clears everything it made", async () => {
    const dir = tempDir();
    const cache = await openPreviewCache(dir, { limitBytes: null });
    await cache.put(previewKey(file), jpeg(800));
    await cache.flush();
    await cache.clear();
    expect(cache.stats()).toMatchObject({ bytes: 0, count: 0 });
    expect(readdirSync(dir)).toEqual([]);
  });

  it("moves to another folder and keeps working there", async () => {
    const from = tempDir();
    const to = join(tempDir(), "Shooty previews");
    const cache = await openPreviewCache(from, { limitBytes: null });
    await cache.put(previewKey(file), jpeg(700), "apple-log");
    await cache.moveTo(to);
    expect(cache.folder).toBe(to);
    expect(existsSync(join(from, `${previewKey(file)}.jpg`))).toBe(false);
    const reopened = await openPreviewCache(to, { limitBytes: null });
    expect((await reopened.get(previewKey(file)))?.log).toBe("apple-log");
  });
});

describe("data folders", () => {
  it("treats folders that differ only in case as one on Windows and macOS", async () => {
    const { samePath } = await import("../src/main/storage.js");
    expect(samePath("/a/Shooty/logs", "/a/Shooty/Logs", "win32")).toBe(true);
    expect(samePath("/a/Shooty/logs", "/a/Shooty/Logs", "darwin")).toBe(true);
    expect(samePath("/a/Shooty/logs", "/a/Shooty/Logs", "linux")).toBe(false);
  });
});

describe("moving old data folders", () => {
  it("leaves a folder alone once it has its new name", async () => {
    const { migrateLegacy } = await import("../src/main/storage.js");
    const app = tempDir();
    const { mkdirSync, writeFileSync } = await import("node:fs");
    mkdirSync(join(app, "Previews"));
    writeFileSync(join(app, "Previews", "a.jpg"), "x");
    await migrateLegacy(app, null);
    expect(readdirSync(app)).toContain("Previews");
    expect(readdirSync(app).some((n) => n.endsWith(".moving"))).toBe(false);
  });

  it("renames an old one", async () => {
    const { migrateLegacy } = await import("../src/main/storage.js");
    const app = tempDir();
    const { mkdirSync } = await import("node:fs");
    mkdirSync(join(app, "scan-cache"));
    await migrateLegacy(app, null);
    expect(readdirSync(app)).toContain("Index");
    expect(readdirSync(app)).not.toContain("scan-cache");
  });
});
