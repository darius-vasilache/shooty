import type { ColorLabel } from "../shared/types.js";

/**
 * Files for editing programs, made from a session once its files have moved.
 *
 * Premiere Pro: an FCP 7 XML ("xmeml") project. File › Import brings it in as a bin named
 * after the session, with a bin per place holding its clips and photos, colour labels from
 * the review, and picks / rejects in the clip's log note.
 */

export interface EditorItem {
  /** Where the file is now, after the move. */
  path: string;
  kind: "photo" | "video";
  durationSec?: number;
  label?: ColorLabel;
  rating?: number;
  pick?: boolean;
  reject?: boolean;
}

export interface EditorBin {
  name: string;
  items: EditorItem[];
}

/** Premiere's label names for the review's colours. */
const PREMIERE_LABEL: Record<ColorLabel, string> = {
  Red: "Rose",
  Yellow: "Yellow",
  Green: "Forest",
  Blue: "Cerulean",
  Purple: "Violet",
};

/** Clip durations are written in frames at this rate; Premiere reads the real one from the file. */
const TIMEBASE = 25;
/** A photo becomes a still of this many frames, Premiere's default still length (5 s). */
const STILL_FRAMES = 5 * TIMEBASE;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** "C:\Shoot\a b.mp4" → "file://localhost/C%3a/Shoot/a%20b.mp4"; "/Volumes/x/a.mp4" → "file://localhost/Volumes/x/a.mp4". */
export function pathUrl(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/").filter((p, i) => p !== "" || i === 0);
  const encoded = parts.map((p) => encodeURIComponent(p).replace(/%3A/g, "%3a"));
  const joined = encoded.join("/");
  return `file://localhost${joined.startsWith("/") ? "" : "/"}${joined}`;
}

const baseName = (path: string) => path.replace(/\\/g, "/").split("/").pop() ?? path;

function note(item: EditorItem): string {
  const parts: string[] = [];
  if (item.pick) parts.push("Pick");
  if (item.reject) parts.push("Reject");
  if (item.rating && item.rating > 0) parts.push("★".repeat(Math.min(5, item.rating)));
  return parts.join(" · ");
}

export function premiereXml(sessionName: string, bins: readonly EditorBin[]): string {
  let n = 0;
  const clip = (item: EditorItem, indent: string) => {
    n++;
    const name = escape(baseName(item.path));
    const frames = item.kind === "video" ? Math.max(1, Math.round((item.durationSec ?? 0) * TIMEBASE)) : STILL_FRAMES;
    const rate = `<rate><timebase>${TIMEBASE}</timebase><ntsc>FALSE</ntsc></rate>`;
    const comment = note(item);
    return [
      `${indent}<clip id="clip-${n}">`,
      `${indent}  <name>${name}</name>`,
      `${indent}  <duration>${frames}</duration>`,
      `${indent}  ${rate}`,
      ...(item.kind === "photo" ? [`${indent}  <stillframe>TRUE</stillframe>`] : []),
      `${indent}  <file id="file-${n}">`,
      `${indent}    <name>${name}</name>`,
      `${indent}    <pathurl>${escape(pathUrl(item.path))}</pathurl>`,
      `${indent}    ${rate}`,
      `${indent}    <duration>${frames}</duration>`,
      `${indent}  </file>`,
      ...(item.label ? [`${indent}  <labels><label2>${PREMIERE_LABEL[item.label]}</label2></labels>`] : []),
      ...(comment ? [`${indent}  <logginginfo><lognote>${escape(comment)}</lognote><good>${item.pick ? "TRUE" : "FALSE"}</good></logginginfo>`] : []),
      `${indent}</clip>`,
    ].join("\n");
  };
  const bin = (b: EditorBin) =>
    [`      <bin>`, `        <name>${escape(b.name)}</name>`, `        <children>`, ...b.items.map((i) => clip(i, "          ")), `        </children>`, `      </bin>`].join("\n");
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<!DOCTYPE xmeml>`,
    `<xmeml version="4">`,
    `  <project>`,
    `    <name>${escape(sessionName)}</name>`,
    `    <children>`,
    ...bins.filter((b) => b.items.length).map(bin),
    `    </children>`,
    `  </project>`,
    `</xmeml>`,
    ``,
  ].join("\n");
}

/* ------------------------------------------------- DaVinci Resolve and Lightroom Classic */

export const EDIT_FORMAT = "shooty-edit";

/** The session file the Resolve script and the Lightroom plugin read ("Send to…"). */
export function editSession(name: string, bins: readonly EditorBin[], now = Date.now()): string {
  return JSON.stringify({ format: EDIT_FORMAT, version: 1, name, createdAt: now, bins: bins.filter((b) => b.items.length) }, null, 1);
}

export type EditingProgram = "resolve" | "lightroom";

/**
 * Where each program looks for add-ons: Resolve lists the scripts in this folder under
 * Workspace › Scripts; Lightroom Classic loads the plugins in its Modules folder by itself.
 * Null where the program doesn't exist (Lightroom on Linux).
 */
export function programFolder(program: EditingProgram, platform: NodeJS.Platform, home: string, appData: string): string | null {
  const join = (...parts: string[]) => parts.join(platform === "win32" ? "\\" : "/");
  if (program === "resolve") {
    if (platform === "win32") return join(appData, "Blackmagic Design", "DaVinci Resolve", "Support", "Fusion", "Scripts", "Utility");
    if (platform === "darwin") return join(home, "Library", "Application Support", "Blackmagic Design", "DaVinci Resolve", "Fusion", "Scripts", "Utility");
    return join(home, ".local", "share", "DaVinciResolve", "Fusion", "Scripts", "Utility");
  }
  if (platform === "win32") return join(appData, "Adobe", "Lightroom", "Modules");
  if (platform === "darwin") return join(home, "Library", "Application Support", "Adobe", "Lightroom", "Modules");
  return null;
}

/** A Lua long string that holds any path. */
const luaString = (text: string) => {
  let level = "";
  while (text.includes(`]${level}]`)) level += "=";
  return `[${level}[${text}]${level}]`;
};

/** The Resolve script as installed: one file, with the JSON reader and the session file's place in it. */
export function resolveScript(sessionFile: string, jsonReader: string, body: string): string {
  return [
    "-- Generated by Shooty: reinstall from Shooty rather than editing this file.",
    `local SESSION_FILE = ${luaString(sessionFile)}`,
    "local decodeJson = (function()",
    jsonReader.trim(),
    "end)()",
    "",
    body,
  ].join("\n");
}

/** The Lightroom plugin's Location.lua: where the session file is. */
export const lightroomLocation = (sessionFile: string) => `-- Generated by Shooty.\nreturn ${luaString(sessionFile)}\n`;
