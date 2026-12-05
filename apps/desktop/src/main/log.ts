import { appendFile, mkdir, rename, stat } from "node:fs/promises";
import { join } from "node:path";
import { app } from "electron";

/**
 * A plain text log in the app's log folder (Windows: %APPDATA%\Shooty\logs, macOS:
 * ~/Library/Logs/Shooty), so "it got stuck" can be traced afterwards. Paths of the
 * user's files are written; nothing leaves the computer.
 */
export const logFolder = (): string => app.getPath("logs");

let ready: Promise<void> | null = null;
/** After the logs folder moves: the next line starts the file there. */
export const logMoved = () => {
  ready = null;
};
const file = () => join(logFolder(), "main.log");

async function prepare(): Promise<void> {
  await mkdir(logFolder(), { recursive: true });
  // Keep it small: start over past 2 MB, keeping one older copy.
  const size = await stat(file()).then((s) => s.size, () => 0);
  if (size > 2_000_000) await rename(file(), join(logFolder(), "main.old.log")).catch(() => {});
}

export function log(...parts: unknown[]): void {
  const line = `${new Date().toISOString()} ${parts.map((p) => (p instanceof Error ? `${p.message}\n${p.stack ?? ""}` : typeof p === "string" ? p : JSON.stringify(p))).join(" ")}\n`;
  // Outside Electron (unit tests) there's no app: the line only goes to stdout.
  if (!app?.isPackaged) process.stdout.write(line);
  if (!app) return;
  ready ??= prepare().catch(() => {});
  void ready.then(() => appendFile(file(), line)).catch(() => {});
}
