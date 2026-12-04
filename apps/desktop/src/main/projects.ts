import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Project, ProjectSummary } from "../shared/types.js";
import { log } from "./log.js";

/** Sessions kept on this computer (Recent projects): one JSON file each in the app's data folder. */

const ID = /^[0-9a-f-]{8,64}$/i;
/** Enough to come back to recent work, few enough to read at once. */
const KEEP = 30;

export function createProjectStore(folder: string) {
  const file = (id: string) => join(folder, `${id}.json`);
  const read = async (id: string): Promise<Project | null> => {
    try {
      return JSON.parse(await readFile(file(id), "utf8")) as Project;
    } catch {
      return null;
    }
  };
  const summary = ({ id, name, createdAt, updatedAt, files, places, applied }: Project): ProjectSummary => ({
    id,
    name,
    createdAt,
    updatedAt,
    files,
    places,
    ...(applied ? { applied } : {}),
  });

  return {
    async list(): Promise<ProjectSummary[]> {
      await mkdir(folder, { recursive: true });
      const all: ProjectSummary[] = [];
      for (const name of await readdir(folder)) {
        const id = name.replace(/\.json$/, "");
        if (!name.endsWith(".json") || !ID.test(id)) continue;
        const p = await read(id);
        if (p) all.push(summary(p));
      }
      all.sort((a, b) => b.updatedAt - a.updatedAt);
      // The oldest beyond the limit go: their files are untouched, only the saved session is.
      for (const old of all.slice(KEEP)) await rm(file(old.id), { force: true });
      return all.slice(0, KEEP);
    },

    read: (id: string) => (ID.test(id) ? read(id) : Promise.resolve(null)),

    async save(project: Project): Promise<void> {
      if (!ID.test(project.id)) throw new Error("Bad project id");
      await mkdir(folder, { recursive: true });
      const tmp = `${file(project.id)}.tmp`;
      await writeFile(tmp, JSON.stringify(project), "utf8");
      await rename(tmp, file(project.id));
    },

    async remove(id: string): Promise<void> {
      if (!ID.test(id)) return;
      await rm(file(id), { force: true });
      log("projects: removed", id);
    },
  };
}
