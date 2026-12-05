import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { editSession, pathUrl, premiereXml, programFolder, resolveScript } from "../src/main/editors.js";

describe("Premiere export", () => {
  it("writes file addresses Premiere reads on Windows and macOS", () => {
    expect(pathUrl("C:\\Shoot\\02 - Biserica\\C0001.MP4")).toBe("file://localhost/C%3a/Shoot/02%20-%20Biserica/C0001.MP4");
    expect(pathUrl("/Volumes/NAS/Nuntă/DSC00001.JPG")).toBe("file://localhost/Volumes/NAS/Nunt%C4%83/DSC00001.JPG");
  });

  it("makes a bin per place with clips, stills, labels and picks", () => {
    const xml = premiereXml("Nunta Ioana & Andrei", [
      { name: "01 - Acasă", items: [{ path: "/s/01/C0001.MP4", kind: "video", durationSec: 12, label: "Red", pick: true }] },
      { name: "02 - Biserica", items: [{ path: "/s/02/DSC1.JPG", kind: "photo", rating: 3 }] },
      { name: "Empty", items: [] },
    ]);
    expect(xml).toContain("<name>Nunta Ioana &amp; Andrei</name>");
    expect(xml.match(/<bin>/g)).toHaveLength(2);
    expect(xml).toContain("<duration>300</duration>");
    expect(xml).toContain("<stillframe>TRUE</stillframe>");
    expect(xml).toContain("<label2>Rose</label2>");
    expect(xml).toContain("<good>TRUE</good>");
    expect(xml).toContain("★★★");
    expect(xml).not.toContain("Empty");
  });
});

describe("DaVinci Resolve and Lightroom Classic", () => {
  const session = editSession("Nunta Ioana", [
    {
      name: "01 - Acasă",
      items: [
        { path: "C:/s/01/C0001.MP4", kind: "video", durationSec: 12, label: "Red", pick: true, rating: 3 },
        { path: "C:/s/01/missing.JPG", kind: "photo" },
      ],
    },
    { name: "02 - Biserica", items: [{ path: "C:/s/02/DSC1.JPG", kind: "photo" }] },
  ]);
  const editors = join(__dirname, "..", "resources", "editors");
  const lua = (() => {
    try {
      execFileSync("lua5.1", ["-v"], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  })();

  it("knows where each program looks for add-ons", () => {
    expect(programFolder("resolve", "win32", "C:\\Users\\a", "C:\\Users\\a\\AppData\\Roaming")).toBe("C:\\Users\\a\\AppData\\Roaming\\Blackmagic Design\\DaVinci Resolve\\Support\\Fusion\\Scripts\\Utility");
    expect(programFolder("lightroom", "darwin", "/Users/a", "")).toBe("/Users/a/Library/Application Support/Adobe/Lightroom/Modules");
    expect(programFolder("lightroom", "linux", "/home/a", "")).toBeNull();
  });

  it.skipIf(!lua)("the Resolve script makes a bin per place, with flags and comments", () => {
    const dir = mkdtempSync(join(tmpdir(), "shooty-resolve-"));
    writeFileSync(join(dir, "session.json"), session);
    const script = resolveScript(join(dir, "session.json"), readFileSync(join(editors, "json.lua"), "utf8"), readFileSync(join(editors, "resolve", "Shooty.lua"), "utf8"));
    writeFileSync(join(dir, "run.lua"), `dofile(${JSON.stringify(join(__dirname, "lua", "resolve-mock.lua"))})\n${script}\n__check()\n`);
    const out = execFileSync("lua5.1", [join(dir, "run.lua")]).toString();
    expect(out).toContain("resolve mock ok");
    expect(out).toContain('Imported 2 files into "Nunta Ioana" (1 not found');
  });

  it.skipIf(!lua)("the Lightroom plugin makes a collection and keyword per place, with stars, picks and labels", () => {
    const dir = mkdtempSync(join(tmpdir(), "shooty-lr-"));
    writeFileSync(join(dir, "session.json"), session);
    const plugin = join(dir, "Shooty.lrplugin");
    cpSync(join(editors, "lightroom", "Shooty.lrplugin"), plugin, { recursive: true });
    copyFileSync(join(editors, "json.lua"), join(plugin, "json.lua"));
    const out = execFileSync("lua5.1", [join(__dirname, "lua", "lr-mock.lua"), plugin, join(dir, "session.json")]).toString();
    expect(out).toContain("lightroom mock ok");
  });
});
