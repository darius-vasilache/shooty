import { app, shell, type Session } from "electron";
import type { UpdateState } from "../shared/types.js";
import { log } from "./log.js";

type AutoUpdater = typeof import("electron-updater").autoUpdater;

/**
 * New versions, from the project's GitHub Releases.
 * - Windows (installed app): electron-updater downloads the new installer in the background
 *   and installs it on restart (or when the app quits).
 * - macOS: the app isn't signed with an Apple Developer ID yet, and macOS refuses to replace an
 *   unsigned app by itself, so Shooty only says a version is out and opens its download page.
 * - Development builds only check.
 * Nothing is sent but the request for the release list.
 */

export const REPO = { owner: "darius-vasilache", repo: "shooty" };
const RELEASES_PAGE = `https://github.com/${REPO.owner}/${REPO.repo}/releases`;

/** -1, 0 or 1. "0.2.0-beta.1" comes before "0.2.0"; numeric parts compare as numbers. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [core, pre] = v.replace(/^v/, "").split("-", 2) as [string, string | undefined];
    return { core: core.split(".").map((n) => Number(n) || 0), pre: pre ? pre.split(".") : [] };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.core[i] ?? 0) - (y.core[i] ?? 0);
    if (d) return Math.sign(d);
  }
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : x.pre.length ? -1 : 1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const np = Number(p);
    const nq = Number(q);
    const d = Number.isNaN(np) || Number.isNaN(nq) ? p.localeCompare(q) : np - nq;
    if (d) return Math.sign(d);
  }
  return 0;
}

interface GithubRelease {
  tag_name: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
}

/** The newest published release this version may move to: pre-releases only from a pre-release. */
export function newestRelease(releases: readonly GithubRelease[], current: string): GithubRelease | null {
  const allowPre = current.includes("-");
  return (
    releases
      .filter((r) => !r.draft && (allowPre || !r.prerelease) && /^v?\d+\.\d+\.\d+/.test(r.tag_name))
      .sort((a, b) => compareVersions(b.tag_name, a.tag_name))[0] ?? null
  );
}

/** Why a request failed, in words a person can act on ("fetch failed" says nothing). */
export function networkProblem(error: unknown): string {
  const text = error instanceof Error ? `${error.message} ${(error.cause as Error | undefined)?.message ?? ""}` : String(error);
  if (/ERR_INTERNET_DISCONNECTED|ENOTFOUND|ERR_NAME_NOT_RESOLVED|EAI_AGAIN/i.test(text)) return "offline";
  if (/CERT|SSL|self.signed/i.test(text)) return "certificate";
  if (/PROXY|ECONNREFUSED|ERR_CONNECTION|ETIMEDOUT|ERR_TIMED_OUT|ECONNRESET/i.test(text)) return "connection";
  return text.trim();
}

export function createUpdater(send: (state: UpdateState) => void, network: Session) {
  let state: UpdateState = { status: "idle", version: app.getVersion() };
  const set = (next: Partial<UpdateState>) => {
    state = { ...state, ...next };
    send(state);
  };
  const canInstall = process.platform === "win32" && app.isPackaged;
  let updater: AutoUpdater | null = null;

  const setupAutoUpdater = async () => {
    if (updater) return updater;
    // electron-updater is CommonJS and defines autoUpdater with a getter, which an ES module
    // import can't see as a named export: take it from the module object.
    const mod = (await import("electron-updater")) as unknown as { autoUpdater?: AutoUpdater; default?: { autoUpdater?: AutoUpdater } };
    const autoUpdater = mod.default?.autoUpdater ?? mod.autoUpdater;
    if (!autoUpdater) throw new Error("The updater could not be loaded");
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.allowPrerelease = app.getVersion().includes("-");
    autoUpdater.logger = { info: (m: unknown) => log("updates:", m), warn: (m: unknown) => log("updates:", m), error: (m: unknown) => log("updates:", m), debug: () => {} };
    autoUpdater.on("update-available", (info) => set({ status: "downloading", latest: info.version, percent: 0, url: RELEASES_PAGE }));
    autoUpdater.on("download-progress", (p) => set({ status: "downloading", percent: Math.round(p.percent) }));
    autoUpdater.on("update-downloaded", (info) => set({ status: "ready", latest: info.version }));
    autoUpdater.on("update-not-available", () => set({ status: "latest" }));
    autoUpdater.on("error", (error) => set({ status: "error", message: error.message }));
    updater = autoUpdater;
    return autoUpdater;
  };

  /** Everywhere else: ask GitHub for the release list and compare versions. */
  const checkByHand = async () => {
    const response = await network.fetch(`https://api.github.com/repos/${REPO.owner}/${REPO.repo}/releases?per_page=20`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "Shooty" },
    });
    // 60 checks an hour per network without an account: a shared office network can run out.
    if (response.status === 403 || response.status === 429) throw new Error("rate-limit");
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const newest = newestRelease((await response.json()) as GithubRelease[], app.getVersion());
    if (newest && compareVersions(newest.tag_name, app.getVersion()) > 0) set({ status: "available", latest: newest.tag_name.replace(/^v/, ""), url: newest.html_url });
    else set({ status: "latest" });
  };

  return {
    get state() {
      return state;
    },
    async check(): Promise<UpdateState> {
      if (state.status === "checking" || state.status === "downloading" || state.status === "ready") return state;
      set({ status: "checking", message: undefined });
      try {
        if (canInstall) await (await setupAutoUpdater()).checkForUpdates();
        else await checkByHand();
      } catch (error) {
        log("updates: check failed", error);
        set({ status: "error", message: error instanceof Error && error.message === "rate-limit" ? "rate-limit" : networkProblem(error) });
      }
      return state;
    },
    /** Restart into the downloaded version (Windows), or open the download page (macOS). */
    async install(): Promise<void> {
      if (state.status === "ready" && updater) {
        // Silent: the installer reuses the folder chosen the first time, then starts Shooty again.
        updater.quitAndInstall(true, true);
        return;
      }
      const url = state.url ?? RELEASES_PAGE;
      if (url.startsWith(RELEASES_PAGE)) await shell.openExternal(url);
    },
  };
}
