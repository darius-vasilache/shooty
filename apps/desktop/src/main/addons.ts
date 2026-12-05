import { access, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { AddOnStatus, EditingProgram } from "../shared/types.js";
import { lightroomLocation, programFolder, resolveScript } from "./editors.js";

/**
 * Shooty's add-ons in editing programs (repo folder `plugins/`): each has its own version.
 * The app carries the latest of each; this installs it into the program's add-on folder,
 * tells which version is there, updates it, and takes it out when turned off.
 */

export const PROGRAMS: readonly EditingProgram[] = ["resolve", "lightroom"];

export interface AddOnPlaces {
  /** The repo's `plugins/` folder, or its copy next to the packaged app. */
  plugins: string;
  /** The session file the add-ons read. */
  sessionFile: string;
  platform: NodeJS.Platform;
  home: string;
  appData: string;
}

const exists = (path: string) => access(path).then(() => true, () => false);

/** "0.10.0" > "0.9.2". */
export function newer(a: string, b: string): boolean {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}

/** The first line of the installed Resolve script, and the marker file in the Lightroom plugin. */
const STAMP = /^-- Shooty plugin: (\w+) (\d+\.\d+\.\d+)/;
const MARKER = "shooty-plugin.json";

export function createAddOns(places: AddOnPlaces) {
  const folderOf = (program: EditingProgram) => programFolder(program, places.platform, places.home, places.appData);
  /** Where the program keeps its own things: there once it has run on this computer. */
  const homeOf = (program: EditingProgram, folder: string) =>
    program === "resolve" ? folder.split(/[\\/]Fusion[\\/]/)[0]!.replace(/[\\/]Support$/, "") : dirname(folder);
  const target = (program: EditingProgram, folder: string) => (program === "resolve" ? join(folder, "Shooty.lua") : join(folder, "Shooty.lrplugin"));

  const latest = async (program: EditingProgram): Promise<string> =>
    (JSON.parse(await readFile(join(places.plugins, program, "package.json"), "utf8")) as { version: string }).version;

  const installedVersion = async (program: EditingProgram, folder: string): Promise<string | null> => {
    try {
      if (program === "resolve") {
        const first = (await readFile(target(program, folder), "utf8")).split("\n", 1)[0] ?? "";
        return STAMP.exec(first)?.[2] ?? (first ? "0.0.0" : null);
      }
      const plugin = target(program, folder);
      if (!(await exists(join(plugin, "Info.lua")))) return null;
      try {
        return (JSON.parse(await readFile(join(plugin, MARKER), "utf8")) as { version: string }).version;
      } catch {
        return "0.0.0";
      }
    } catch {
      return null;
    }
  };

  async function status(program: EditingProgram): Promise<AddOnStatus> {
    const folder = folderOf(program);
    const version = await latest(program);
    if (!folder) return { available: false, found: false, installed: null, latest: version };
    return { available: true, found: await exists(homeOf(program, folder)), installed: await installedVersion(program, folder), latest: version };
  }

  async function install(program: EditingProgram): Promise<string> {
    const folder = folderOf(program);
    if (!folder) throw new Error("Not available on this system");
    const version = await latest(program);
    const json = await readFile(join(places.plugins, "shared", "json.lua"), "utf8");
    const source = join(places.plugins, program);
    if (program === "resolve") {
      await mkdir(folder, { recursive: true });
      const body = await readFile(join(source, "Shooty.lua"), "utf8");
      await writeFile(target(program, folder), `-- Shooty plugin: resolve ${version}\n${resolveScript(places.sessionFile, json, body)}`, "utf8");
    } else {
      const plugin = target(program, folder);
      await mkdir(plugin, { recursive: true });
      const info = (await readFile(join(source, "Shooty.lrplugin", "Info.lua"), "utf8")).replace(
        /VERSION = \{[^}]*\}/,
        () => {
          const [major, minor, revision] = version.split(".");
          return `VERSION = { major = ${major}, minor = ${minor}, revision = ${revision} }`;
        },
      );
      await writeFile(join(plugin, "Info.lua"), info, "utf8");
      await writeFile(join(plugin, "Import.lua"), await readFile(join(source, "Shooty.lrplugin", "Import.lua")));
      await writeFile(join(plugin, "json.lua"), json, "utf8");
      await writeFile(join(plugin, "Location.lua"), lightroomLocation(places.sessionFile), "utf8");
      await writeFile(join(plugin, MARKER), JSON.stringify({ id: program, version }), "utf8");
    }
    return version;
  }

  /** Turned off: taken out of the program (Shooty keeps the latest, so turning it on puts it back). */
  async function remove(program: EditingProgram): Promise<void> {
    const folder = folderOf(program);
    if (folder) await rm(target(program, folder), { recursive: true, force: true });
  }

  return {
    status,
    install,
    remove,
    async all(): Promise<Record<EditingProgram, AddOnStatus>> {
      return { resolve: await status("resolve"), lightroom: await status("lightroom") };
    },
    /** Installed ones older than the ones Shooty carries, brought up to date. Returns what changed. */
    async updateAll(skip: readonly EditingProgram[] = []): Promise<EditingProgram[]> {
      const changed: EditingProgram[] = [];
      for (const program of PROGRAMS) {
        if (skip.includes(program)) continue;
        const s = await status(program);
        if (s.installed && newer(s.latest, s.installed)) {
          await install(program);
          changed.push(program);
        }
      }
      return changed;
    },
  };
}

/** The file the Windows installer leaves with the programs ticked on its "editing programs" page. */
export const INSTALLER_CHOICES = "installer-programs.json";

/** The installer's ticks, as settings: add-ons left unticked stay off, Premiere's XML follows its tick. */
export function installerChoices(text: string): { on: EditingProgram[]; addOnsOff: EditingProgram[]; premiereXml: boolean } | null {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    const ticked = (key: string) => raw[key] === 1 || raw[key] === true;
    return {
      on: PROGRAMS.filter((p) => ticked(p)),
      addOnsOff: PROGRAMS.filter((p) => !ticked(p)),
      premiereXml: ticked("premiere"),
    };
  } catch {
    return null;
  }
}

