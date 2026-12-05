import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createAddOns, installerChoices, newer } from "../src/main/addons.js";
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
  const plugins = join(__dirname, "..", "..", "..", "plugins");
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
    const script = resolveScript(join(dir, "session.json"), readFileSync(join(plugins, "shared", "json.lua"), "utf8"), readFileSync(join(plugins, "resolve", "Shooty.lua"), "utf8"));
    writeFileSync(join(dir, "run.lua"), `dofile(${JSON.stringify(join(plugins, "resolve", "mock-api.lua"))})\n${script}\n__check()\n`);
    const out = execFileSync("lua5.1", [join(dir, "run.lua")]).toString();
    expect(out).toContain("resolve mock ok");
    expect(out).toContain('Imported 2 files into "Nunta Ioana" (1 not found');
  });

  it.skipIf(!lua)("the Lightroom plugin makes a collection and keyword per place, with stars, picks and labels", () => {
    const dir = mkdtempSync(join(tmpdir(), "shooty-lr-"));
    writeFileSync(join(dir, "session.json"), session);
    const plugin = join(dir, "Shooty.lrplugin");
    cpSync(join(plugins, "lightroom", "Shooty.lrplugin"), plugin, { recursive: true });
    copyFileSync(join(plugins, "shared", "json.lua"), join(plugin, "json.lua"));
    const out = execFileSync("lua5.1", [join(plugins, "lightroom", "mock-sdk.lua"), plugin, join(dir, "session.json")]).toString();
    expect(out).toContain("lightroom mock ok");
  });
});

describe("add-ons, each with its own version", () => {
  const plugins = join(__dirname, "..", "..", "..", "plugins");
  const setup = () => {
    const home = mkdtempSync(join(tmpdir(), "shooty-home-"));
    mkdirSync(join(home, ".local", "share", "DaVinciResolve"), { recursive: true });
    return { home, addOns: createAddOns({ plugins, sessionFile: join(home, "session.json"), platform: "linux", home, appData: join(home, ".config") }) };
  };
  const version = (program: string) => (JSON.parse(readFileSync(join(plugins, program, "package.json"), "utf8")) as { version: string }).version;

  it("installs, tells the version, updates an older one, and takes it out when turned off", async () => {
    const { home, addOns } = setup();
    expect(await addOns.status("resolve")).toMatchObject({ available: true, found: true, installed: null, latest: version("resolve") });
    expect((await addOns.status("lightroom")).available).toBe(false);
    await addOns.install("resolve");
    const script = join(home, ".local", "share", "DaVinciResolve", "Fusion", "Scripts", "Utility", "Shooty.lua");
    expect(readFileSync(script, "utf8").split("\n")[0]).toBe(`-- Shooty plugin: resolve ${version("resolve")}`);
    expect((await addOns.status("resolve")).installed).toBe(version("resolve"));
    // An older one (or one from before versions): brought up to date.
    writeFileSync(script, "-- Shooty plugin: resolve 0.0.1\nprint('old')\n");
    expect(await addOns.updateAll()).toEqual(["resolve"]);
    expect((await addOns.status("resolve")).installed).toBe(version("resolve"));
    // Turned off: gone, and not updated by updateAll.
    await addOns.remove("resolve");
    expect(existsSync(script)).toBe(false);
    expect(await addOns.updateAll(["resolve"])).toEqual([]);
  });

  it("keeps each add-on's version in its own package.json, with a changelog", () => {
    for (const program of ["resolve", "lightroom"]) {
      expect(version(program)).toMatch(/^\d+\.\d+\.\d+$/);
      expect(readFileSync(join(plugins, program, "CHANGELOG.md"), "utf8")).toContain(`## ${version(program)}`);
    }
    expect(newer("0.10.0", "0.9.2")).toBe(true);
    expect(newer("0.1.0", "0.1.0")).toBe(false);
  });
});

describe("the installer's editing programs page", () => {
  it("turns its ticks into settings", () => {
    expect(installerChoices('{"resolve":1,"lightroom":0,"premiere":0}')).toEqual({ on: ["resolve"], addOnsOff: ["lightroom"], premiereXml: false });
    expect(installerChoices('{"resolve":0,"lightroom":1,"premiere":1}')).toEqual({ on: ["lightroom"], addOnsOff: ["resolve"], premiereXml: true });
    expect(installerChoices("not json")).toBeNull();
  });
});

