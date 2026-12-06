import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { availableParallelism, homedir } from "node:os";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, dialog, ipcMain, nativeImage, protocol, session, shell } from "electron";
import { ExifTool } from "exiftool-vendored";
import { decodeAvatar, decodeProfile, encodeAvatar, eventPresetSchema, parsePresetText, serializePreset, logToDisplayLut, mergeProfiles, parseProfile, parseReport, parseReportJson, ReportError, sanitizeSegment, setProfile, upsertItem, type LogProfile, type ProfileCamera, type Report, type ShootyProfile } from "@shooty/core";
import { COLOR_LABELS, type EditingProgram, type EditorStatus, type Marks } from "../shared/types.js";
import type {
  ApplyRequest,
  AppSettings,
  MapDetail,
  Project,
  StorageName,
  LoadedReport,
  Progress,
  ScanRequest,
  ScannedMedia,
} from "../shared/types.js";
import { applyMoves, undoJournal, type PlannedMove } from "./apply.js";
import { createQrDecoder } from "./qr.js";
import { probeCameras, scan, type MediaRecord } from "./scan.js";
import { loadSettings, loadSettingsSync, sanitize, saveSettings } from "./settings.js";
import { log, logFolder, logMoved } from "./log.js";
import { createMapStore, REGIONS } from "./maps.js";
import { folderSize, migrateLegacy, moveFolder, STORAGE_NAMES, storagePaths, targetIn } from "./storage.js";
import { createPlaceNamer } from "./place-names.js";
import { createUpdater, networkProblem } from "./updates.js";
import { createProjectStore } from "./projects.js";
import { AUTHOR_URL } from "../shared/links.js";
import { openScanCache, type ScanCache } from "./scan-cache.js";
import type { FileFacts } from "./scan.js";
import { openPreviewCache, previewKey, type PreviewCache } from "./previews.js";
import { createThumbnailer, SCRUB_FRAMES } from "./thumbs.js";
import { editSession, premiereXml, type EditorBin } from "./editors.js";
import { createAddOns, INSTALLER_CHOICES, installerChoices } from "./addons.js";

const THUMB_SCHEME = "shooty-thumb";
const TILE_WIDTH = 480;
const VIEWER_MAX_EDGE = 2560;

/** Shrinks to tile size; never enlarges a small embedded thumbnail (that only makes it blurrier and bigger). */
function resizeTile(bytes: Uint8Array): Uint8Array | null {
  const image = nativeImage.createFromBuffer(Buffer.from(bytes));
  if (image.isEmpty()) return null;
  return (image.getSize().width > TILE_WIDTH ? image.resize({ width: TILE_WIDTH, quality: "good" }) : image).toJPEG(82);
}

function resizeViewer(bytes: Uint8Array): Uint8Array | null {
  const image = nativeImage.createFromBuffer(Buffer.from(bytes));
  if (image.isEmpty()) return null;
  const { width, height } = image.getSize();
  const scale = Math.min(1, VIEWER_MAX_EDGE / Math.max(width, height));
  const display = scale < 1
    ? image.resize({ width: Math.round(width * scale), height: Math.round(height * scale), quality: "best" })
    : image;
  return display.toJPEG(90);
}

/** Marks come from the renderer: keep only well-formed values. */
function cleanMarks(marks: Marks | undefined): Marks | undefined {
  if (!marks) return undefined;
  const out: Marks = {};
  if (Number.isInteger(marks.rating) && marks.rating! >= 0 && marks.rating! <= 5) out.rating = marks.rating!;
  if (marks.pick === true) out.pick = true;
  if (marks.reject === true) out.reject = true;
  if (marks.label && (COLOR_LABELS as readonly string[]).includes(marks.label)) out.label = marks.label;
  return Object.keys(out).length ? out : undefined;
}

const LUTS = new Map<LogProfile, Uint8Array>();

/** A log frame as a normal-looking picture: transfer curve per channel, then a saturation lift. */
function logTile(bytes: Uint8Array, profile: LogProfile): Uint8Array | null {
  const image = nativeImage.createFromBuffer(Buffer.from(bytes));
  if (image.isEmpty()) return null;
  const small = image.getSize().width > TILE_WIDTH ? image.resize({ width: TILE_WIDTH, quality: "good" }) : image;
  const { width, height } = small.getSize();
  const pixels = Buffer.from(small.toBitmap());
  let lut = LUTS.get(profile);
  if (!lut) LUTS.set(profile, (lut = logToDisplayLut(profile)));
  const saturation = 1.35;
  // toBitmap is BGRA on every platform Electron runs on.
  for (let i = 0; i < pixels.length; i += 4) {
    const b = lut[pixels[i]!]!;
    const g = lut[pixels[i + 1]!]!;
    const r = lut[pixels[i + 2]!]!;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    pixels[i] = Math.max(0, Math.min(255, luma + (b - luma) * saturation));
    pixels[i + 1] = Math.max(0, Math.min(255, luma + (g - luma) * saturation));
    pixels[i + 2] = Math.max(0, Math.min(255, luma + (r - luma) * saturation));
  }
  return nativeImage.createFromBitmap(pixels, { width, height }).toJPEG(82);
}
const devServer = process.env.ELECTRON_RENDERER_URL;
const here = fileURLToPath(new URL(".", import.meta.url));

const MAP_SCHEME = "shooty-map";

protocol.registerSchemesAsPrivileged([
  { scheme: THUMB_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  // The map: the bundled world map, label fonts and downloaded region tiles, all from disk.
  { scheme: MAP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

if (!app.requestSingleInstanceLock()) app.quit();

// Graphics, decided before the app is ready.
// - The map needs WebGL2. Where the graphics card (or driver) can't give it, or hardware
//   acceleration is off, Chromium may draw WebGL in software with SwiftShader, but only when
//   asked to. Its risk is untrusted web content; Shooty only shows its own local pages and
//   blocks the network for them.
// - Hardware acceleration can be turned off in Settings, for drivers that misbehave.
app.commandLine.appendSwitch("enable-unsafe-swiftshader");
// "My location" on Windows: ask Windows' own location service (Wi-Fi, GPS), not a web service.
app.commandLine.appendSwitch("enable-features", "WinrtGeolocationImplementation");
const startupSettings = loadSettingsSync(join(app.getPath("userData"), "settings.json"));
if (!startupSettings.hardwareAcceleration) app.disableHardwareAcceleration();

// One folder for everything the app writes (see storage.ts). The window's own internals go in
// a "Chromium" folder instead of spreading a dozen folders next to settings.json, and logs sit
// next to the rest instead of in the system's log folder.
const appFolder = app.getPath("userData");
const legacyLogs = app.getPath("logs");
let storage = storagePaths(appFolder, startupSettings.folders);
app.setPath("sessionData", join(appFolder, "Chromium"));
app.setPath("crashDumps", join(appFolder, "Chromium", "Crashpad"));
app.setPath("logs", storage.logs);

// Reading metadata waits on the disk (or the network, for a NAS) far more than on the CPU,
// so run more ExifTool processes than the library's default of a quarter of the cores.
process.on("unhandledRejection", (reason) => log("unhandled rejection", reason));
process.on("uncaughtException", (error) => log("uncaught exception", error));

const exiftool = new ExifTool({ taskTimeoutMillis: 60_000, maxProcs: Math.min(8, Math.max(4, availableParallelism())) });
const decodeQr = createQrDecoder();

/**
 * The renderer is never trusted with paths it made up: it can only act on
 * folders the user picked in a system dialog and files found by the last scan.
 */
const allowedFolders = new Set<string>();
const journals = new Set<string>();
let records = new Map<string, MediaRecord>();
let previews: PreviewCache | undefined;
let maps: ReturnType<typeof createMapStore> | undefined;
let placeNamer: ReturnType<typeof createPlaceNamer> | undefined;
let updates: ReturnType<typeof createUpdater> | undefined;
let projects: ReturnType<typeof createProjectStore> | undefined;
let scanCache: ScanCache<FileFacts> | undefined;
/** The bundled world map, read once: land, borders and cities. */
let baseMap: Promise<Record<string, unknown>> | undefined;
/** The bundled world map and fonts: next to the app when packaged, in the project in development. */
const pluginsFolder = () => (app.isPackaged ? join(process.resourcesPath, "plugins") : join(app.getAppPath(), "..", "..", "plugins"));
const editorSessionFile = () => join(appFolder, "Editors", "session.json");
let addOns: ReturnType<typeof createAddOns> | undefined;
const addOnsNow = () =>
  (addOns ??= createAddOns({ plugins: pluginsFolder(), sessionFile: editorSessionFile(), platform: process.platform, home: homedir(), appData: app.getPath("appData") }));
async function editorStatus(): Promise<EditorStatus> {
  const off = (await loadSettings(settingsPath)).addOnsOff;
  const all = await addOnsNow().all();
  return {
    resolve: { ...all.resolve, enabled: !off.includes("resolve") },
    lightroom: { ...all.lightroom, enabled: !off.includes("lightroom") },
  };
}
const mapResources = () => (app.isPackaged ? join(process.resourcesPath, "maps") : join(app.getAppPath(), "resources", "maps"));
let previewsPaused = false;
/** Sessions moved in this run, for exporting to an editing program afterwards. */
const sessions = new Map<string, { name: string; destination: string; bins: EditorBin[] }>();
let thumbnailer: ReturnType<typeof createThumbnailer> | undefined;
let settingsPath = "";
const RELEASES_URL = "https://github.com/darius-vasilache/shooty/releases";
let window: BrowserWindow | undefined;

const sendProgress = (progress: Progress) => window?.webContents.send("progress", progress);
// Tiles drawn again sharper, told to the window a second at a time.
const sharper = new Set<string>();
let sharperTimer: NodeJS.Timeout | undefined;
const sharperTile = (id: string) => {
  sharper.add(id);
  sharperTimer ??= setTimeout(() => {
    sharperTimer = undefined;
    window?.webContents.send("thumbs:sharper", [...sharper]);
    sharper.clear();
  }, 1000);
};
const allow = (paths: string[]) => paths.forEach((p) => allowedFolders.add(resolve(p)));
const isAllowed = (path: string) => allowedFolders.has(resolve(path));
/** A picked folder, or the folder that directly holds one (so a session folder can sit next to the cards). */
const isAllowedRoot = (path: string) => isAllowed(path) || [...allowedFolders].some((folder) => dirname(folder) === resolve(path));

function createWindow(): void {
  const isMac = process.platform === "darwin";
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 680,
    show: false,
    backgroundColor: "#000000",
    title: "Shooty",
    titleBarStyle: isMac ? "hiddenInset" : "hidden",
    ...(isMac ? { trafficLightPosition: { x: 18, y: 15 } } : { titleBarOverlay: { color: "#000000", symbolColor: "#B3B3B3", height: 44 } }),
    webPreferences: {
      preload: join(here, "../preload/index.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  window.once("ready-to-show", () => window?.show());
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!devServer || !url.startsWith(devServer)) event.preventDefault();
  });
  if (devServer) void window.loadURL(devServer);
  else void window.loadFile(join(here, "../renderer/index.html"));
}

function lockDownNetwork(): void {
  // Offline by design: the app never talks to the internet. In development the
  // only allowed origin is the local Vite server.
  const devOrigin = devServer ? new URL(devServer).origin : undefined;
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] },
    (details, callback) => {
      const ok = devOrigin !== undefined && new URL(details.url).origin.replace(/^ws/, "http") === devOrigin;
      callback({ cancel: !ok });
    },
  );
  // The only permission: where you are, asked when you press "My location" on the map. It comes
  // from the computer's own location service (Windows Location, macOS Location Services).
  // And the camera, video only, for scanning the phone's code during setup.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const videoOnly = permission === "media" && "mediaTypes" in details && (details.mediaTypes ?? []).every((t) => t === "video");
    callback(permission === "geolocation" || videoOnly);
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission, _origin, details) => permission === "geolocation" || (permission === "media" && details.mediaType !== "audio"));
}

function registerMaps(): void {
  protocol.handle(MAP_SCHEME, async (request) => {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    const headers = { "access-control-allow-origin": "*" };
    try {
      if (url.host === "tiles" && maps && parts.length === 4) {
        const [id, z, x, y] = [parts[0]!, Number(parts[1]), Number(parts[2]), Number(parts[3]!.replace(/\.\w+$/, ""))];
        if (![z, x, y].every(Number.isInteger)) return new Response(null, { status: 400 });
        const tile = await maps.tile(id, z, x, y);
        // No tile is an empty tile, not an error: the map just draws nothing there.
        return new Response(tile ? new Uint8Array(tile) : null, { status: tile ? 200 : 204, headers: { ...headers, "content-type": "application/x-protobuf" } });
      }
      const layer = url.host === "base" ? /^(land|borders|cities)\.json$/.exec(parts.join("/"))?.[1] : undefined;
      if (layer) {
        baseMap ??= readFile(join(mapResources(), "base.json"), "utf8").then((text) => JSON.parse(text) as Record<string, unknown>);
        return new Response(JSON.stringify((await baseMap)[layer]), { headers: { ...headers, "content-type": "application/json" } });
      }
      if (url.host === "fonts" && parts.length === 2 && /^Noto Sans [A-Za-z]+(,Noto Sans [A-Za-z]+)*$/.test(parts[0]!) && /^\d+-\d+\.pbf$/.test(parts[1]!)) {
        // A font stack may list several faces ("Noto Sans Regular,Noto Sans Medium"): the first is enough.
        const face = parts[0]!.split(",")[0]!;
        const file = join(mapResources(), "fonts", face, parts[1]!);
        return new Response(await readFile(file).catch(() => new Uint8Array(0)), { headers: { ...headers, "content-type": "application/x-protobuf" } });
      }
    } catch (error) {
      log("maps: could not serve", request.url, error);
      return new Response(null, { status: 500, headers });
    }
    return new Response(null, { status: 404, headers });
  });
}

function registerThumbnails(): void {
  protocol.handle(THUMB_SCHEME, async (request) => {
    const url = new URL(request.url);
    const id = url.pathname.replace(/^\//, "");
    const record = records.get(id);
    if (!record || !thumbnailer) return new Response(null, { status: 404 });
    const viewer = url.searchParams.get("view") === "photo";
    const frame = Number(url.searchParams.get("frame"));
    if (url.searchParams.has("frame")) {
      if (record.kind !== "video" || !Number.isInteger(frame) || frame < 0 || frame >= SCRUB_FRAMES) return new Response(null, { status: 404 });
      // The cover first: it finds out whether the clip is log, which its frames follow.
      await thumbnailer.get(id, record);
      const jpeg = await thumbnailer.getFrame(id, record, frame);
      return jpeg ? new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg", "cache-control": "max-age=3600" } }) : new Response(null, { status: 404 });
    }
    if (viewer && record.kind !== "photo") return new Response(null, { status: 404 });
    // Development only: SHOOTY_DEBUG_SLOW_PREVIEWS=2000 pretends previews come from a slow NAS.
    const slow = !app.isPackaged ? Number(process.env.SHOOTY_DEBUG_SLOW_PREVIEWS ?? 0) : 0;
    if (slow > 0) await new Promise((r) => setTimeout(r, slow * (0.5 + Math.random())));
    const jpeg = viewer ? await thumbnailer.getViewer(id, record) : await thumbnailer.get(id, record);
    if (!jpeg) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(jpeg), {
      headers: { "content-type": "image/jpeg", "cache-control": viewer ? "no-store" : "max-age=3600" },
    });
  });
}

const reportError = (error: unknown): string =>
  error instanceof ReportError
    ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).slice(0, 3).join("; ")
    : error instanceof Error
      ? error.message
      : String(error);

function registerIpc(): void {
  ipcMain.handle("app:info", () => ({ version: app.getVersion(), hardwareAcceleration: startupSettings.hardwareAcceleration }));
  ipcMain.handle("updates:state", () => updates?.state);
  ipcMain.handle("updates:check", () => updates?.check());
  ipcMain.handle("updates:install", () => updates?.install());
  ipcMain.handle("projects:list", () => projects?.list() ?? []);
  ipcMain.handle("projects:save", async (_e, project: Project) => {
    if (!projects) return;
    // Only folders the user picked in this run are kept: a project can't widen what the app may touch.
    const operators = (project.operators ?? []).map((o) => ({ ...o, folders: (o.folders ?? []).filter((f) => isAllowed(f)) }));
    const destination = project.review?.destination;
    const review = project.review && destination && !isAllowedRoot(destination) ? { ...project.review, destination: undefined } : project.review;
    await projects.save({ ...project, operators, ...(review ? { review } : {}), updatedAt: Date.now() });
  });
  ipcMain.handle("projects:open", async (_e, id: string) => {
    const project = await projects?.read(String(id));
    if (!project) return null;
    // Saved by this app from folders the user picked: they may be used again.
    for (const o of project.operators) allow(o.folders);
    return project;
  });
  ipcMain.handle("projects:delete", async (_e, id: string) => {
    await projects?.remove(String(id));
    return projects?.list() ?? [];
  });
  ipcMain.handle("scan-cache:clear", () => scanCache?.clear());
  ipcMain.handle("app:relaunch", () => {
    app.relaunch();
    app.exit(0);
  });
  ipcMain.handle("media:clip", (_e, id: string) => {
    const record = records.get(String(id));
    return record?.log ? { log: record.log } : {};
  });
  ipcMain.handle("open:logs", () => shell.openPath(logFolder()));
  ipcMain.on("log:error", (_e, text: unknown) => log("renderer error:", String(text).slice(0, 8000)));
  ipcMain.handle("media:reveal", (_e, id: string) => {
    const record = records.get(String(id));
    if (record) shell.showItemInFolder(record.path);
  });
  // The only link the app opens: a fixed address, in the user's browser, on their click.
  ipcMain.handle("open:releases", () => shell.openExternal(RELEASES_URL));
  // The author's page: a fixed address, opened only on the user's click.
  ipcMain.handle("open:author", () => (AUTHOR_URL ? shell.openExternal(AUTHOR_URL) : undefined));
  ipcMain.handle("settings:get", () => loadSettings(settingsPath));
  ipcMain.handle("settings:set", async (_e, patch: Partial<AppSettings>) => {
    const current = await loadSettings(settingsPath);
    // Data folders only change through "Move" (a folder the user picked in a dialog).
    let next = sanitize({ ...current, ...patch, folders: current.folders });
    // The character and language are part of the profile shared with the phone: stamp them.
    const stamped: Partial<Pick<ShootyProfile, "avatar" | "locale">> = {};
    if (patch.avatar) stamped.avatar = encodeAvatar(next.avatar);
    if (patch.locale && patch.locale !== current.locale) stamped.locale = next.locale;
    if (Object.keys(stamped).length) next = { ...next, profile: setProfile(next.profile, stamped) };
    await saveSettings(settingsPath, next);
    if (next.previewLimitGb !== current.previewLimitGb) await previews?.setLimit(limitBytes(next));
    return next;
  });

  // The profile shared with the phone: combine one received (QR, file, report) with ours, or
  // take it instead of ours (the same choice the phone offers).
  ipcMain.handle("profile:merge", async (_e, incoming: unknown, how: unknown) => {
    const other = parseProfile(incoming);
    if (!other) throw new Error("Not a Shooty profile");
    const current = await loadSettings(settingsPath);
    const merged = how === "replace" ? other : mergeProfiles(current.profile, other);
    let next: AppSettings = { ...current, profile: merged };
    // What the other device changed last applies here too (all of it, when it replaces ours).
    const theirs = (key: "avatar" | "locale") => how === "replace" || (merged.updatedAt[key] ?? 0) > (current.profile.updatedAt[key] ?? -1);
    const avatar = merged.avatar && theirs("avatar") ? decodeAvatar(merged.avatar) : null;
    if (avatar) next = { ...next, avatar };
    if (merged.locale && theirs("locale")) next = { ...next, locale: merged.locale };
    if (merged.setupDone) next = { ...next, onboarded: true };
    next = sanitize(next);
    await saveSettings(settingsPath, next);
    log(how === "replace" ? "profile: replaced by one from another device" : "profile: merged one from another device");
    return next;
  });
  ipcMain.handle("profile:export", async () => {
    const result = await dialog.showSaveDialog(window!, { defaultPath: "Shooty.shooty-profile", filters: [{ name: "Shooty profile", extensions: ["shooty-profile"] }] });
    if (result.canceled || !result.filePath) return false;
    await writeFile(result.filePath, JSON.stringify((await loadSettings(settingsPath)).profile, null, 2), "utf8");
    return true;
  });
  ipcMain.handle("profile:import", async () => {
    const result = await dialog.showOpenDialog(window!, { properties: ["openFile"], filters: [{ name: "Shooty", extensions: ["shooty-profile", "shooty", "json"] }] });
    const path = result.filePaths[0];
    if (result.canceled || !path) return null;
    const text = await readFile(path, "utf8");
    // A profile file, or a phone report that carries one.
    const direct = decodeProfile(text);
    if (direct) return direct;
    try {
      return parseProfile(parseReportJson(text).profile);
    } catch {
      return null;
    }
  });
  ipcMain.handle("preset:export", async (_e, input: unknown) => {
    const preset = eventPresetSchema.parse(input);
    const safe = preset.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Shooty";
    const result = await dialog.showSaveDialog(window!, { defaultPath: `${safe}.shooty-preset`, filters: [{ name: "Shooty event type", extensions: ["shooty-preset"] }] });
    if (result.canceled || !result.filePath) return false;
    await writeFile(result.filePath, serializePreset(preset), "utf8");
    return true;
  });
  ipcMain.handle("preset:import", async () => {
    const result = await dialog.showOpenDialog(window!, { properties: ["openFile"], filters: [{ name: "Shooty event type", extensions: ["shooty-preset", "json", "txt"] }] });
    const path = result.filePaths[0];
    if (result.canceled || !path) return null;
    // A .shooty-preset file, or the phone's Share text saved as one.
    return parsePresetText(await readFile(path, "utf8"));
  });
  // A camera frame from "Scan the phone's code": the QR text, if there is one.
  ipcMain.handle("qr:read", async (_e, png: Uint8Array) => {
    if (!(png instanceof Uint8Array) || png.length > 8_000_000) return [];
    return decodeQr(png).catch(() => []);
  });
  // "Read my cameras from a card": the bodies in a folder, from a sample of its files.
  ipcMain.handle("cameras:probe", async (_e, folder: string) => {
    if (!isAllowed(folder)) throw new Error("Folder not allowed");
    return probeCameras(folder, exiftool);
  });

  const previewStats = () => ({ ...(previews?.stats() ?? { folder: "", bytes: 0, count: 0 }), paused: previewsPaused });
  ipcMain.handle("previews:stats", previewStats);
  ipcMain.handle("previews:clear", async () => {
    await previews?.clear();
    // Tiles already drawn in this session would otherwise be served from memory, not made again.
    thumbnailer?.reset();
    log("previews: cleared");
    return previewStats();
  });
  ipcMain.handle("previews:move", async () => {
    if (!previews) return null;
    const result = await dialog.showOpenDialog(window!, { properties: ["openDirectory", "createDirectory"], defaultPath: previews.folder });
    const picked = result.filePaths[0];
    if (result.canceled || !picked) return null;
    // A folder of its own inside the one picked, so clearing never touches the user's files.
    await relocate("previews", resolve(targetIn(picked, "previews")));
    return previewStats();
  });

  // Settings › Advanced: where each kind of data lives.
  const listStorage = async () =>
    Promise.all(
      STORAGE_NAMES.map(async (name) => ({ name, path: storage[name], bytes: await folderSize(storage[name]), isDefault: storage[name] === storagePaths(appFolder)[name] })),
    );
  ipcMain.handle("storage:list", async () => ({ appFolder, folders: await listStorage() }));
  const isStorageName = (name: unknown): name is StorageName => STORAGE_NAMES.includes(name as StorageName);
  ipcMain.handle("storage:move", async (_e, name: StorageName) => {
    if (!isStorageName(name)) return null;
    const result = await dialog.showOpenDialog(window!, { properties: ["openDirectory", "createDirectory"], defaultPath: storage[name] });
    const picked = result.filePaths[0];
    if (result.canceled || !picked) return null;
    await relocate(name, resolve(targetIn(picked, name)));
    return listStorage();
  });
  ipcMain.handle("storage:reset", async (_e, name: StorageName) => {
    if (isStorageName(name)) await relocate(name, storagePaths(appFolder)[name]);
    return listStorage();
  });
  ipcMain.handle("storage:move-all", async () => {
    const result = await dialog.showOpenDialog(window!, { properties: ["openDirectory", "createDirectory"] });
    const picked = result.filePaths[0];
    if (result.canceled || !picked) return null;
    const root = basename(picked).toLowerCase() === "shooty" ? picked : join(picked, "Shooty");
    for (const name of STORAGE_NAMES) await relocate(name, join(root, storagePaths("")[name]));
    return listStorage();
  });
  ipcMain.handle("storage:open", async (_e, name: StorageName | "app") => {
    const dir = name === "app" ? appFolder : isStorageName(name) ? storage[name] : null;
    if (dir) {
      await mkdir(dir, { recursive: true });
      await shell.openPath(dir);
    }
  });
  ipcMain.handle("maps:regions", () => REGIONS.map(({ id, name }) => ({ id, name })));
  ipcMain.handle("maps:packs", () => maps?.list() ?? []);
  // Network failures reach the window as a short reason it can explain ("offline", "certificate"…).
  const explained = <T,>(work: Promise<T>) =>
    work.catch((error: unknown) => {
      if (error instanceof Error && /abort/i.test(`${error.name} ${error.message}`)) throw error;
      log("maps: failed", error);
      throw new Error(networkProblem(error));
    });
  ipcMain.handle("maps:estimate", (_e, regionId: string, detail: MapDetail) => explained(maps!.estimate(String(regionId), detail)));
  ipcMain.handle("maps:download", (_e, regionId: string, detail: MapDetail) =>
    explained(maps!.download(String(regionId), detail, (p) => window?.webContents.send("maps:progress", p))),
  );
  ipcMain.on("maps:cancel", () => maps?.cancel());
  ipcMain.handle("maps:place-names", (_e, spots: Array<{ lat: number; lon: number }>, radius: number, locale: string) =>
    placeNamer
      ? placeNamer
          .names(
            (Array.isArray(spots) ? spots : []).slice(0, 500).filter((p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon)),
            Number(radius) || 200,
            locale === "ro" ? "ro" : "en",
          )
          .catch((error: unknown) => {
            log("maps: naming places failed", error);
            return [];
          })
      : [],
  );
  ipcMain.handle("maps:delete", async (_e, id: string) => {
    await maps?.remove(String(id));
    return maps?.list() ?? [];
  });
  ipcMain.handle("previews:pause", (_e, paused: boolean) => {
    previewsPaused = paused === true;
    thumbnailer?.setPaused(previewsPaused);
  });
  ipcMain.handle("system:languages", () => app.getPreferredSystemLanguages());

  ipcMain.handle("dialog:folders", async () => {
    const result = await dialog.showOpenDialog(window!, { properties: ["openDirectory", "multiSelections"] });
    allow(result.filePaths);
    return result.filePaths;
  });
  ipcMain.handle("dialog:destination", async () => {
    const result = await dialog.showOpenDialog(window!, { properties: ["openDirectory", "createDirectory"] });
    allow(result.filePaths);
    return result.filePaths[0] ?? null;
  });
  ipcMain.handle("dialog:reports", async (): Promise<LoadedReport[]> => {
    const result = await dialog.showOpenDialog(window!, {
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Shooty report", extensions: ["shooty", "json"] }],
    });
    return Promise.all(
      result.filePaths.map(async (path) => {
        try {
          return { path, fileName: basename(path), report: parseReportJson(await readFile(path, "utf8")) };
        } catch (error) {
          return { path, fileName: basename(path), error: reportError(error) };
        }
      }),
    );
  });

  let activeScan: AbortController | undefined;
  ipcMain.on("cancel-scan", () => activeScan?.abort());
  ipcMain.handle("scan", async (_e, request: ScanRequest) => {
    for (const operator of request.operators) {
      for (const folder of operator.folders) if (!isAllowed(folder)) throw new Error(`Folder not allowed: ${folder}`);
    }
    // Reports come back from the renderer: validate them again.
    const reports: Record<string, Report[]> = {};
    for (const [id, list] of Object.entries(request.reports)) reports[id] = list.map((r) => parseReport(r));

    const started = Date.now();
    log("scan: start", { folders: request.operators.flatMap((o) => o.folders) });
    let lastPhase = "";
    activeScan?.abort();
    const controller = new AbortController();
    activeScan = controller;
    const out = await scan(request.operators, reports, {
      exiftool,
      decodeQr,
      ...(scanCache ? { cache: scanCache } : {}),
      signal: controller.signal,
      onProgress: (p) => {
        if (controller.signal.aborted) return;
        if (p.phase !== lastPhase) log(`scan: ${p.phase} (${Date.now() - started} ms, ${p.total} to do)`);
        lastPhase = p.phase;
        sendProgress(p);
      },
    });
    controller.signal.throwIfAborted();
    log(`scan: done in ${Date.now() - started} ms`, { files: out.records.length, syncs: out.syncs.length, errors: out.errors.length });
    for (const e of out.errors.slice(0, 50)) log("scan: could not read", e);
    records = new Map(out.records.map((r) => [r.id, r]));
    // "My cameras" grows with every scan: new bodies are added to the profile.
    void rememberCameras(out.records).catch((error: unknown) => log("profile: could not remember cameras", error));
    thumbnailer?.dispose();
    thumbnailer = createThumbnailer(exiftool, resizeTile, logTile, previews!, resizeViewer, sharperTile);
    thumbnailer.setPaused(previewsPaused);
    const media: ScannedMedia[] = out.records.map(({ path: _path, sidecars: _sidecars, modified: _modified, ...rest }) => rest);
    return { media, syncs: out.syncs, errors: out.errors };
  });

  ipcMain.handle("apply", async (_e, request: ApplyRequest) => {
    if (!isAllowedRoot(request.destination)) throw new Error("Destination not allowed");
    const folder = request.folder?.trim() ? sanitizeSegment(request.folder) : "";
    const destination = folder ? join(resolve(request.destination), folder) : resolve(request.destination);
    await mkdir(destination, { recursive: true });
    allow([destination]);
    const moves: PlannedMove[] = request.moves.map((m) => {
      const record = records.get(m.mediaId);
      if (!record) throw new Error(`Unknown media ${m.mediaId}`);
      const gps =
        request.writeGps && record.kind === "photo" && !record.hasGps && m.gps && Math.abs(m.gps.lat) <= 90 && Math.abs(m.gps.lon) <= 180
          ? m.gps
          : undefined;
      const marks = cleanMarks(m.marks);
      const rename = typeof m.fileName === "string" && m.fileName.trim() ? sanitizeSegment(m.fileName).slice(0, 150) : undefined;
      return { source: record.path, sidecars: record.sidecars, segments: m.segments, ...(rename ? { rename } : {}), ...(gps ? { gps } : {}), ...(marks ? { marks } : {}) };
    });
    const result = await applyMoves(destination, moves, { exiftool, onProgress: sendProgress });
    journals.add(result.journalPath);
    // What an editing program needs later (Done › Export for Premiere): where each file is now, and its place.
    try {
      const movedTo = new Map<string, string>();
      for (const line of (await readFile(result.journalPath, "utf8")).split("\n")) {
        if (!line) continue;
        const entry = JSON.parse(line) as { type: string; from?: string; to?: string };
        if (entry.type === "move" && entry.from && entry.to) movedTo.set(entry.from, entry.to);
      }
      const bins = new Map<string, EditorBin>();
      for (const m of request.moves) {
        const record = records.get(m.mediaId)!;
        // Not in the journal: already where it belonged (nothing to move), unless it failed.
        const to = movedTo.get(record.path) ?? (result.failed.some((f) => f.fileName === record.fileName) ? undefined : record.path);
        if (!to) continue;
        const name = m.place?.trim() || "Shooty";
        const bin = bins.get(name) ?? bins.set(name, { name, items: [] }).get(name)!;
        const marks = cleanMarks(m.marks);
        bin.items.push({ path: to, kind: record.kind, ...(record.durationSec ? { durationSec: record.durationSec } : {}), ...(marks ?? {}) });
      }
      sessions.set(result.journalPath, { name: basename(destination), destination, bins: [...bins.values()] });
    } catch (error) {
      log("export: could not note the moved files", error);
    }
    if ((await loadSettings(settingsPath)).previewCleanAfterMove && previews) {
      const moved = request.moves.flatMap((m) => {
        const record = records.get(m.mediaId);
        return record && !result.failed.some((f) => f.fileName === record.fileName) ? [previewKey(record)] : [];
      });
      await previews.remove(moved);
      log(`previews: removed ${moved.length} after the move`);
    }
    return result;
  });

  ipcMain.handle("export:premiere", async (_e, journalPath: string) => {
    const session = sessions.get(journalPath);
    if (!session) throw new Error("Unknown session");
    const result = await dialog.showSaveDialog(window!, {
      defaultPath: join(session.destination, `${session.name} - Premiere.xml`),
      filters: [{ name: "Final Cut Pro XML (Premiere Pro)", extensions: ["xml"] }],
    });
    if (result.canceled || !result.filePath) return false;
    await writeFile(result.filePath, premiereXml(session.name, session.bins), "utf8");
    log(`export: Premiere XML with ${session.bins.length} bins`);
    return true;
  });

  const program = (value: unknown): EditingProgram => {
    if (value !== "resolve" && value !== "lightroom") throw new Error("Unknown program");
    return value;
  };
  const setOff = async (p: EditingProgram, off: boolean) => {
    const current = await loadSettings(settingsPath);
    const list = current.addOnsOff.filter((x) => x !== p);
    await saveSettings(settingsPath, { ...current, addOnsOff: off ? [...list, p] : list });
  };
  ipcMain.handle("editors:status", () => editorStatus());
  // Install, update, or turn back on: the latest Shooty carries.
  ipcMain.handle("editors:install", async (_e, p: unknown) => {
    const version = await addOnsNow().install(program(p));
    await setOff(program(p), false);
    log(`add-ons: ${String(p)} ${version} installed`);
    return editorStatus();
  });
  // Turned off: out of the program until turned on again.
  ipcMain.handle("editors:remove", async (_e, p: unknown) => {
    await addOnsNow().remove(program(p));
    await setOff(program(p), true);
    log(`add-ons: ${String(p)} turned off`);
    return editorStatus();
  });
  ipcMain.handle("editors:update-all", async () => {
    const changed = await addOnsNow().updateAll((await loadSettings(settingsPath)).addOnsOff);
    if (changed.length) log(`add-ons: updated ${changed.join(", ")}`);
    return editorStatus();
  });
  // Done › Send to…: the session goes where the add-on reads it (put in or brought up to date first).
  ipcMain.handle("editors:send", async (_e, journalPath: string, p: unknown) => {
    const session = sessions.get(journalPath);
    if (!session) throw new Error("Unknown session");
    const which = program(p);
    const s = await addOnsNow().status(which);
    if (!s.installed || s.installed !== s.latest) await addOnsNow().install(which);
    await setOff(which, false);
    await mkdir(dirname(editorSessionFile()), { recursive: true });
    await writeFile(editorSessionFile(), editSession(session.name, session.bins), "utf8");
    log(`add-ons: session sent to ${which}, ${session.bins.length} places`);
    return true;
  });

  ipcMain.handle("undo", async (_e, journalPath: string) => {
    if (!journals.has(journalPath)) throw new Error("Unknown journal");
    return undoJournal(journalPath, { exiftool, onProgress: sendProgress });
  });

  ipcMain.handle("reveal", async (_e, path: string) => {
    if (isAllowed(path)) {
      await shell.openPath(path);
      return;
    }
    // A file inside a folder the user picked: open its folder with the file selected.
    const target = resolve(path);
    const inside = [...allowedFolders].some((folder) => target.startsWith(folder.endsWith(sep) ? folder : folder + sep));
    if (!inside) throw new Error("Path not allowed");
    shell.showItemInFolder(target);
  });
}

/** Adds camera bodies seen in a scan to the profile's "My cameras" (nicknames are kept). */
async function rememberCameras(records: ReadonlyArray<{ clock: string; cameraLabel: string }>): Promise<void> {
  const settings = await loadSettings(settingsPath);
  const known = new Set(settings.profile.cameras.map((c) => c.id));
  let cameras = settings.profile.cameras;
  for (const r of records) {
    const id = r.clock.split(":").slice(0, -2).join(":");
    if (!id || known.has(id) || !r.cameraLabel) continue;
    known.add(id);
    cameras = upsertItem<ProfileCamera>(cameras, { id, label: r.cameraLabel });
  }
  if (cameras !== settings.profile.cameras) await saveSettings(settingsPath, { ...settings, profile: { ...settings.profile, cameras } });
}

/**
 * Moves one kind of data to another folder and keeps using it there: stores that hold files
 * open let go first, and come back pointing at the new place.
 */
async function relocate(name: StorageName, to: string): Promise<void> {
  const from = storage[name];
  if (resolve(from) === resolve(to)) return;
  if (name === "previews" && previews) await previews.moveTo(to);
  else {
    if (name === "maps") await maps?.closeAll();
    if (name === "index") await scanCache?.save();
    await moveFolder(from, to);
  }
  storage = { ...storage, [name]: to };
  const network = session.fromPartition("shooty-network", { cache: false });
  if (name === "maps") maps = createMapStore(to, (input, init) => network.fetch(input as string, init));
  if (name === "projects") projects = createProjectStore(to);
  if (name === "index") scanCache = openScanCache<FileFacts>(to);
  if (name === "logs") {
    app.setPath("logs", to);
    logMoved();
  }
  const settings = await loadSettings(settingsPath);
  const isDefault = resolve(to) === resolve(storagePaths(appFolder)[name]);
  const folders = { ...settings.folders };
  if (isDefault) delete folders[name];
  else folders[name] = to;
  await saveSettings(settingsPath, { ...settings, folders });
}

const limitBytes = (settings: AppSettings) => (settings.previewLimitGb === null ? null : settings.previewLimitGb * 1024 ** 3);

void app.whenReady().then(async () => {
  settingsPath = join(app.getPath("userData"), "settings.json");
  // Folders from earlier versions move into the layout once ("previews" → "Previews"…).
  await migrateLegacy(appFolder, legacyLogs).catch((error: unknown) => log("storage: migration failed", error));
  const settings = await loadSettings(settingsPath);
  previews = await openPreviewCache(storage.previews, { limitBytes: limitBytes(settings) });
  log("previews:", previews.stats());
  // Just installed on Windows: the programs ticked in the installer get their add-on; the
  // others stay out of sight. Read once.
  const choices = await readFile(join(appFolder, INSTALLER_CHOICES), "utf8").then(installerChoices, () => null);
  if (choices) {
    await saveSettings(settingsPath, { ...(await loadSettings(settingsPath)), addOnsOff: choices.addOnsOff, premiereXml: choices.premiereXml });
    for (const p of choices.on) await addOnsNow().install(p).catch((error: unknown) => log(`add-ons: could not install ${p}`, error));
    for (const p of choices.addOnsOff) await addOnsNow().remove(p).catch(() => undefined);
    await rm(join(appFolder, INSTALLER_CHOICES), { force: true });
    log("add-ons: installer choices", choices);
  }
  // An update may have brought newer add-ons: the installed ones follow, unless turned off.
  const afterChoices = choices ? await loadSettings(settingsPath) : settings;
  if (afterChoices.addOnsAutoUpdate) {
    void addOnsNow()
      .updateAll(afterChoices.addOnsOff)
      .then((changed) => changed.length && log(`add-ons: updated at startup: ${changed.join(", ")}`))
      .catch((error: unknown) => log("add-ons: could not update", error));
  }
  lockDownNetwork();
  registerThumbnails();
  // The app's own trips to the internet (map downloads, update checks) use a session of their
  // own: Chromium's network stack, so the system proxy and certificates apply (Node's fetch
  // ignores them, and fails behind antivirus HTTPS scanning), and the window's lockdown stays as it is.
  const network = session.fromPartition("shooty-network", { cache: false });
  projects = createProjectStore(storage.projects);
  scanCache = openScanCache<FileFacts>(storage.index);
  maps = createMapStore(storage.maps, (input, init) => network.fetch(input as string, init));
  placeNamer = createPlaceNamer({ packs: () => maps!.list(), tile: (id, z, x, y) => maps!.tile(id, z, x, y), citiesFile: join(mapResources(), "base.json") });
  updates = createUpdater((state) => window?.webContents.send("updates:state", state), network);
  // A quiet look for a new version a little after startup, unless turned off in Settings.
  if (settings.checkForUpdates) setTimeout(() => void updates?.check(), 8_000);
  registerMaps();
  registerIpc();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("will-quit", () => {
  void exiftool.end();
  void previews?.flush();
});
