import type { EventPreset, ShootyProfile } from "@shooty/core";
import type { LatLon, LocalePreference, LogProfile, Report, SyncPoint, TimeBasis } from "@shooty/core";

/** One person on the shoot, as set up on the first screen. */
export interface OperatorSetup {
  id: string;
  name: string;
  folders: string[];
}

export interface LoadedReport {
  path: string;
  fileName: string;
  report?: Report;
  error?: string;
}

/** A photo or clip found while scanning, as the renderer sees it. */
export interface PhotoMetadata {
  lens?: string;
  aperture?: number;
  exposureTime?: number;
  iso?: number;
}

export interface ScannedMedia {
  id: string;
  operatorId: string;
  fileName: string;
  kind: "photo" | "video";
  photo?: PhotoMetadata;
  clock: string;
  captureTime: number;
  timeBasis: TimeBasis;
  /** Where the capture time came from; `file` means no camera metadata. */
  timeSource: "metadata" | "file";
  cameraLabel: string;
  hasGps: boolean;
  sizeBytes: number;
  /** GPS the camera itself wrote into the file. */
  position?: LatLon;
  /** A phone: its clock sets itself, so it needs no sync. */
  trustedClock?: boolean;
  /** Clips only. */
  durationSec?: number;
  /** Clips shot in a log profile; their previews are shown in Rec.709. */
  log?: LogProfile;
}

export interface FoundSync extends SyncPoint {
  mediaId: string;
  cameraLabel: string;
}

export interface ScanRequest {
  operators: OperatorSetup[];
  /** Reports per operator id, used to find QR syncs near recorded sync moments. */
  reports: Record<string, Report[]>;
}

export interface ScanResult {
  media: ScannedMedia[];
  syncs: FoundSync[];
  errors: Array<{ path: string; message: string }>;
}

export type ScanPhase = "listing" | "metadata" | "sync";

export interface Progress {
  phase: ScanPhase | "moving" | "undoing";
  done: number;
  total: number;
}

export const COLOR_LABELS = ["Red", "Yellow", "Green", "Blue", "Purple"] as const;
export type ColorLabel = (typeof COLOR_LABELS)[number];

/**
 * What the user marked on a file during review, written as XMP when files move:
 * stars as xmp:Rating (−1 = rejected, as Bridge and Lightroom read it), the colour as
 * xmp:Label (Lightroom, Bridge), a pick as xmpDM:good (Premiere's good take).
 */
export interface Marks {
  rating?: number;
  pick?: boolean;
  reject?: boolean;
  label?: ColorLabel;
}

export interface MoveInstruction {
  mediaId: string;
  /** Folder path below the destination, already rendered from the template. */
  segments: string[];
  /** A new file name without extension, from the file name template; absent keeps the name. */
  fileName?: string;
  /** Position to write if the file has no GPS yet. */
  gps?: LatLon;
  marks?: Marks;
  /** The place it belongs to, as shown ("02 - Biserica"): a bin in the editing program. */
  place?: string;
}

export interface ApplyRequest {
  /** A folder the user picked, or the folder that holds one of their card folders. */
  destination: string;
  /** A new folder to create inside `destination` for this session; empty sorts straight into it. */
  folder?: string;
  writeGps: boolean;
  moves: MoveInstruction[];
}

export type EditingProgram = "resolve" | "lightroom";

/** One of Shooty's add-ons in an editing program. */
export interface AddOnStatus {
  /** The program exists on this system (no Lightroom on Linux). */
  available: boolean;
  /** The program has run on this computer. */
  found: boolean;
  /** The version in the program; null when it isn't there. */
  installed: string | null;
  /** The version Shooty carries. */
  latest: string;
}

export type EditorStatus = Record<EditingProgram, AddOnStatus & { enabled: boolean }>;

export interface ApplyResult {
  journalPath: string;
  destination: string;
  moved: number;
  gpsWritten: number;
  /** Files that got stars, a flag or a colour label. */
  marked?: number;
  failed: Array<{ fileName: string; message: string }>;
}

export interface UndoResult {
  restored: number;
  failed: Array<{ fileName: string; message: string }>;
}

export type MotionPreference = "full" | "reduced";

export interface AppSettings {
  locale: LocalePreference;
  /** "reduced" turns animations off even when the system allows them. */
  motion: MotionPreference;
  /** Where previews are kept; empty means the app's data folder. */
  previewFolder: string;
  /** Size limit for previews in GB; null = no limit. */
  previewLimitGb: number | null;
  /** Remove the previews of files once they've been moved. */
  previewCleanAfterMove: boolean;
  /** Draw with the graphics card. Off helps with broken drivers; takes effect after a restart. */
  hardwareAcceleration: boolean;
  /** Look for a new version on GitHub when the app starts. */
  checkForUpdates: boolean;
  /** How a new session starts, unless its event type says otherwise. */
  defaults: SessionDefaults;
  /** Data folders moved out of the app's own folder (Settings › Advanced); absent = default. */
  folders: Partial<Record<StorageName, string>>;
  /** The little pixel photographer on the first screen. */
  avatar: AvatarOptions;
  /** Who you are and how you work, shared with the phone (see core/profile.ts). */
  profile: ShootyProfile;
  /** The first-start setup was done or skipped (Settings › General › Run setup again). */
  onboarded: boolean;
  /**
   * Where earlier versions kept the user's event types. They now live in `profile.eventTypes`
   * (so Sync carries them to the phone); a list found here is moved there when settings load.
   */
  eventTypes?: EventPreset[];
  /** Offer "Export for Premiere Pro" (an XML) on the last screen. */
  premiereXml: boolean;
  /** Add-ons the user turned off: not put back or updated by themselves. */
  addOnsOff: EditingProgram[];
  /** Bring installed add-ons up to date when Shooty starts (after an update brought newer ones). */
  addOnsAutoUpdate: boolean;
}

/** The pixel character: palette indices and styles (see renderer/src/avatar.ts). */
export interface AvatarOptions {
  skin: number;
  hair: "short" | "long" | "bun" | "curly" | "buzz";
  hairColor: number;
  top: number;
  pants: number;
  camera: "dslr" | "cinema" | "phone";
  accessory: "none" | "cap" | "beanie" | "glasses" | "headphones";
}

/** The kinds of data Shooty keeps, each in a folder of its own. */
export type StorageName = "projects" | "previews" | "maps" | "index" | "logs";

export interface StorageFolder {
  name: StorageName;
  path: string;
  bytes: number;
  isDefault: boolean;
}

export interface SessionDefaults {
  radiusMeters: number;
  minDwellMs: number;
  transit: "nearest-in-time" | "unknown";
  /** Folder layout, e.g. "{date}/{seq} - {place}". */
  folderTemplate: string;
  /** File names, e.g. "{date}_{place}_{nr:4}"; "{original}" keeps the camera's names. */
  fileNameTemplate: string;
  writeGps: boolean;
}

export const PREVIEW_LIMITS_GB = [1, 5, 20] as const;

/** How much a region pack keeps: roads (zoom 12), streets (13) or buildings too (14). */
export type MapDetail = "roads" | "streets" | "buildings";
export const MAP_DETAIL_LEVELS: readonly MapDetail[] = ["roads", "streets", "buildings"];

/** A country whose map can be downloaded. */
export interface MapRegion {
  id: string;
  name: { en: string; ro: string };
}

/** A downloaded region of the map. */
export interface MapPack extends MapRegion {
  /** [west, south, east, north] */
  bbox: [number, number, number, number];
  detail: MapDetail;
  bytes: number;
  /** The Protomaps build it was cut from (YYYYMMDD). */
  build: string;
  createdAt: number;
}

export interface MapDownloadProgress {
  regionId: string;
  phase: "index" | "tiles" | "saving";
  done: number;
  total: number;
}

export interface PreviewStats {
  folder: string;
  bytes: number;
  count: number;
  /** True while previews are paused. */
  paused: boolean;
}

/**
 * Everything decided on the review screen, saved with the project so reopening it brings it
 * all back. File ids are stable (made from the path), so the edits find their files again.
 */
export interface ReviewSnapshot {
  options?: { radiusMeters: number; minDwellMs: number; transit: "nearest-in-time" | "unknown" };
  names?: Record<string, string>;
  destination?: string;
  template?: string;
  fileTemplate?: string;
  writeGps?: boolean;
  folder?: string;
  overrides?: Record<string, string>;
  checkOutput?: "stay" | "folder";
  userPlaces?: Array<{ id: string; name: string; position?: { lat: number; lon: number }; radiusMeters: number }>;
  marks?: Record<string, Marks>;
  pastedGps?: Record<string, { lat: number; lon: number }>;
  cameraOverrides?: Array<[string, { id: string; label: string; trusted?: boolean }]>;
  addedCameras?: Array<{ id: string; label: string; trusted?: boolean }>;
  cameraNames?: Record<string, string>;
  clockFix?: Record<string, number>;
  /** Files whose own time was set by hand (their date was only the file's): ms to take off. */
  timeFix?: Record<string, number>;
}

export interface ProjectOperator {
  id: string;
  name: string;
  folders: string[];
  reports: LoadedReport[];
}

/** A session kept on this computer, listed under Recent projects. */
export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  files: number;
  places: number;
  /** Set once its files were moved: reopening it would find empty folders. */
  applied?: { at: number; destination: string };
}

export interface Project extends ProjectSummary {
  operators: ProjectOperator[];
  /** The event type picked before the scan, kept as it was then. */
  eventType?: EventPreset;
  review?: ReviewSnapshot;
}

/** Where looking for a new version stands. */
export interface UpdateState {
  status: "idle" | "checking" | "latest" | "available" | "downloading" | "ready" | "error";
  /** This app's version. */
  version: string;
  /** The newer version, once found. */
  latest?: string;
  /** Download progress, 0–100. */
  percent?: number;
  /** The release page (where the update can't install itself). */
  url?: string;
  message?: string;
}

export interface AppInfo {
  version: string;
  /** Whether this run uses the graphics card (the setting may have changed since it started). */
  hardwareAcceleration: boolean;
}

/** The API the preload script exposes on `window.shooty`. */
export interface ShootyApi {
  platform: NodeJS.Platform;
  appInfo(): Promise<AppInfo>;
  /** Restarts the app (to apply hardware acceleration). */
  relaunch(): Promise<void>;
  /** Combines a profile from the other device with this one (or, "replace", takes it instead); returns the settings after. */
  mergeProfile(profile: ShootyProfile, how?: "combine" | "replace"): Promise<AppSettings>;
  /** Saves the profile as a .shooty-profile file (to send to the phone). */
  exportProfile(): Promise<boolean>;
  /** Opens a .shooty-profile file or a phone report carrying one. */
  importProfile(): Promise<ShootyProfile | null>;
  /** Saves an event type as a `.shooty-preset` file the user picks; false if cancelled. */
  exportEventType(preset: EventPreset): Promise<boolean>;
  /** DaVinci Resolve and Lightroom Classic: on this computer, and whether Shooty's add-on is in it. */
  editorStatus(): Promise<EditorStatus>;
  /** Puts in, updates or turns back on Shooty's script in Resolve / plugin in Lightroom Classic. */
  installEditor(program: EditingProgram): Promise<EditorStatus>;
  /** Turns it off: taken out of the program. */
  removeEditor(program: EditingProgram): Promise<EditorStatus>;
  /** Brings every installed add-on up to the version Shooty carries. */
  updateEditors(): Promise<EditorStatus>;
  /** Hands a session just moved to the Resolve script / Lightroom plugin (installing it if needed). */
  sendToEditor(journalPath: string, program: "resolve" | "lightroom"): Promise<boolean>;
  /** Saves a Premiere Pro project (FCP XML: a bin per place) for a session just moved; false if cancelled. */
  exportPremiere(journalPath: string): Promise<boolean>;
  /** Reads a `.shooty-preset` file; null if cancelled. Throws if it isn't one. */
  importEventType(): Promise<EventPreset | null>;
  /** QR codes in a picture (a camera frame), as text. */
  readQr(png: Uint8Array): Promise<string[]>;
  /** Camera bodies in a folder, from a sample of its files. */
  probeCameras(folder: string): Promise<Array<{ id: string; label: string; files: number }>>;
  listProjects(): Promise<ProjectSummary[]>;
  /** Saves (creates or updates) a project; folders the app wasn't given are dropped. */
  saveProject(project: Project): Promise<void>;
  /** Loads a project and lets the app use its folders again. */
  openProject(id: string): Promise<Project | null>;
  deleteProject(id: string): Promise<ProjectSummary[]>;
  /** Where each kind of data is kept, with its size. */
  storageFolders(): Promise<{ appFolder: string; folders: StorageFolder[] }>;
  /** Asks for a folder and moves that data there; null when the user cancels. */
  moveStorage(name: StorageName): Promise<StorageFolder[] | null>;
  /** Moves that data back into the app's own folder. */
  resetStorage(name: StorageName): Promise<StorageFolder[]>;
  /** Asks for a folder and moves all the data into "<it>/Shooty". */
  moveAllStorage(): Promise<StorageFolder[] | null>;
  openStorage(name: StorageName | "app"): Promise<void>;
  /** Forgets every earlier read of files, so the next scan reads them all. */
  clearScanCache(): Promise<void>;
  updateState(): Promise<UpdateState>;
  checkForUpdates(): Promise<UpdateState>;
  /** Restarts into a downloaded update, or opens the download page where it can't install itself. */
  installUpdate(): Promise<void>;
  onUpdateState(listener: (state: UpdateState) => void): () => void;
  getSettings(): Promise<AppSettings>;
  setSettings(settings: Partial<AppSettings>): Promise<AppSettings>;
  systemLanguages(): Promise<string[]>;
  pickFolders(): Promise<string[]>;
  pickDestination(): Promise<string | null>;
  pickReports(): Promise<LoadedReport[]>;
  cancelScan(): void;
  scan(request: ScanRequest): Promise<ScanResult>;
  apply(request: ApplyRequest): Promise<ApplyResult>;
  undo(journalPath: string): Promise<UndoResult>;
  reveal(path: string): Promise<void>;
  /** Opens the project's Releases page in the default browser. */
  openReleases(): Promise<void>;
  /** The author's page (Instagram), when one is set; empty otherwise. */
  authorLink: string;
  openAuthor(): Promise<void>;
  thumbnailUrl(mediaId: string): string;
  /** Tiles drawn again from the photo (sharper than the camera's thumbnail); their thumbnailUrl changed. */
  onThumbsSharper(listener: (ids: string[]) => void): () => void;
  /** Frame `i` (0–9) across a clip, for scrubbing on hover. */
  scrubFrameUrl(mediaId: string, i: number): string;
  photoUrl(mediaId: string): string;
  /** Opens the file's folder with the file selected. */
  revealMedia(mediaId: string): Promise<void>;
  /** Known once the clip's tile has been drawn. */
  clipInfo(mediaId: string): Promise<{ log?: LogProfile }>;
  /** Opens the folder with Shooty's log files, for bug reports. */
  openLogs(): Promise<void>;
  previewStats(): Promise<PreviewStats>;
  clearPreviews(): Promise<PreviewStats>;
  /** Asks for a folder and moves the previews there; null when the user cancels. */
  movePreviews(): Promise<PreviewStats | null>;
  pausePreviews(paused: boolean): Promise<void>;
  mapRegions(): Promise<MapRegion[]>;
  mapPacks(): Promise<MapPack[]>;
  /** Downloads a region (the only use of the internet), reporting progress until it's saved. */
  /** Size in bytes of a region at this detail, read from the map's index (needs the internet). */
  estimateMap(regionId: string, detail: MapDetail): Promise<number>;
  downloadMap(regionId: string, detail: MapDetail): Promise<MapPack>;
  cancelMapDownload(): void;
  deleteMap(id: string): Promise<MapPack[]>;
  /** Offline names for spots (a venue, neighbourhood or town nearby), null where none is known. */
  placeNames(spots: Array<{ lat: number; lon: number }>, radiusMeters: number, locale: string): Promise<Array<string | null>>;
  onMapProgress(listener: (progress: MapDownloadProgress) => void): () => void;
  /** Writes a renderer error to main.log. */
  logError(text: string): void;
  onProgress(listener: (progress: Progress) => void): () => void;
}
