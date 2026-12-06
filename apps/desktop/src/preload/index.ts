import { contextBridge, ipcRenderer } from "electron";
import { AUTHOR_URL } from "../shared/links.js";
import type { MapDownloadProgress, Progress, ShootyApi, UpdateState } from "../shared/types.js";

/** Tiles drawn again sharper: a new address makes the window fetch them anew. */
const sharpened = new Map<string, number>();
const sharperListeners = new Set<(ids: string[]) => void>();
ipcRenderer.on("thumbs:sharper", (_event, ids: string[]) => {
  for (const id of ids) sharpened.set(id, (sharpened.get(id) ?? 0) + 1);
  for (const listener of sharperListeners) listener(ids);
});

const api: ShootyApi = {
  platform: process.platform,
  appInfo: () => ipcRenderer.invoke("app:info"),
  relaunch: () => ipcRenderer.invoke("app:relaunch"),
  mergeProfile: (profile, how) => ipcRenderer.invoke("profile:merge", profile, how),
  exportProfile: () => ipcRenderer.invoke("profile:export"),
  importProfile: () => ipcRenderer.invoke("profile:import"),
  exportEventType: (preset: unknown) => ipcRenderer.invoke("preset:export", preset),
  importEventType: () => ipcRenderer.invoke("preset:import"),
  exportPremiere: (journalPath: string) => ipcRenderer.invoke("export:premiere", journalPath),
  editorStatus: () => ipcRenderer.invoke("editors:status"),
  installEditor: (program) => ipcRenderer.invoke("editors:install", program),
  removeEditor: (program) => ipcRenderer.invoke("editors:remove", program),
  updateEditors: () => ipcRenderer.invoke("editors:update-all"),
  sendToEditor: (journalPath, program) => ipcRenderer.invoke("editors:send", journalPath, program),
  readQr: (png) => ipcRenderer.invoke("qr:read", png),
  probeCameras: (folder) => ipcRenderer.invoke("cameras:probe", folder),
  listProjects: () => ipcRenderer.invoke("projects:list"),
  saveProject: (project) => ipcRenderer.invoke("projects:save", project),
  openProject: (id) => ipcRenderer.invoke("projects:open", id),
  deleteProject: (id) => ipcRenderer.invoke("projects:delete", id),
  clearScanCache: () => ipcRenderer.invoke("scan-cache:clear"),
  storageFolders: () => ipcRenderer.invoke("storage:list"),
  moveStorage: (name) => ipcRenderer.invoke("storage:move", name),
  resetStorage: (name) => ipcRenderer.invoke("storage:reset", name),
  moveAllStorage: () => ipcRenderer.invoke("storage:move-all"),
  openStorage: (name) => ipcRenderer.invoke("storage:open", name),
  updateState: () => ipcRenderer.invoke("updates:state"),
  checkForUpdates: () => ipcRenderer.invoke("updates:check"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  onUpdateState: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, state: UpdateState) => listener(state);
    ipcRenderer.on("updates:state", handler);
    return () => ipcRenderer.removeListener("updates:state", handler);
  },
  getSettings: () => ipcRenderer.invoke("settings:get"),
  setSettings: (settings) => ipcRenderer.invoke("settings:set", settings),
  systemLanguages: () => ipcRenderer.invoke("system:languages"),
  pickFolders: () => ipcRenderer.invoke("dialog:folders"),
  pickDestination: () => ipcRenderer.invoke("dialog:destination"),
  pickReports: () => ipcRenderer.invoke("dialog:reports"),
  cancelScan: () => ipcRenderer.send("cancel-scan"),
  scan: (request) => ipcRenderer.invoke("scan", request),
  apply: (request) => ipcRenderer.invoke("apply", request),
  undo: (journalPath) => ipcRenderer.invoke("undo", journalPath),
  reveal: (path) => ipcRenderer.invoke("reveal", path),
  openReleases: () => ipcRenderer.invoke("open:releases"),
  authorLink: AUTHOR_URL,
  openAuthor: () => ipcRenderer.invoke("open:author"),
  thumbnailUrl: (mediaId) => `shooty-thumb://media/${encodeURIComponent(mediaId)}${sharpened.has(mediaId) ? `?v=${sharpened.get(mediaId)}` : ""}`,
  onThumbsSharper: (listener) => {
    sharperListeners.add(listener);
    return () => sharperListeners.delete(listener);
  },
  scrubFrameUrl: (mediaId, i) => `shooty-thumb://media/${encodeURIComponent(mediaId)}?frame=${i}`,
  photoUrl: (mediaId) => `shooty-thumb://media/${encodeURIComponent(mediaId)}?view=photo`,
  clipInfo: (mediaId) => ipcRenderer.invoke("media:clip", mediaId),
  revealMedia: (mediaId) => ipcRenderer.invoke("media:reveal", mediaId),
  openLogs: () => ipcRenderer.invoke("open:logs"),
  previewStats: () => ipcRenderer.invoke("previews:stats"),
  clearPreviews: () => ipcRenderer.invoke("previews:clear"),
  movePreviews: () => ipcRenderer.invoke("previews:move"),
  pausePreviews: (paused) => ipcRenderer.invoke("previews:pause", paused),
  logError: (text) => ipcRenderer.send("log:error", text),
  mapRegions: () => ipcRenderer.invoke("maps:regions"),
  mapPacks: () => ipcRenderer.invoke("maps:packs"),
  estimateMap: (regionId, detail) => ipcRenderer.invoke("maps:estimate", regionId, detail),
  downloadMap: (regionId, detail) => ipcRenderer.invoke("maps:download", regionId, detail),
  cancelMapDownload: () => ipcRenderer.send("maps:cancel"),
  deleteMap: (id) => ipcRenderer.invoke("maps:delete", id),
  placeNames: (spots, radius, locale) => ipcRenderer.invoke("maps:place-names", spots, radius, locale),
  onMapProgress: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: MapDownloadProgress) => listener(progress);
    ipcRenderer.on("maps:progress", handler);
    return () => ipcRenderer.removeListener("maps:progress", handler);
  },
  onProgress: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: Progress) => listener(progress);
    ipcRenderer.on("progress", handler);
    return () => ipcRenderer.removeListener("progress", handler);
  },
};

contextBridge.exposeInMainWorld("shooty", api);
