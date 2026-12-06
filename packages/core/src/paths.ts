/**
 * Folder templates such as `{date}/{seq} - {place}/{operator}`.
 *
 * Tokens: any key of the `vars` object. `{seq}` is zero-padded to two digits;
 * `{seq:3}` pads to three. Each rendered segment is made safe for Windows,
 * macOS and Linux file systems.
 */
export type TemplateVars = Record<string, string | number | undefined>;

/** Tokens a folder template may use. */
export const TEMPLATE_TOKENS = ["date", "seq", "place", "operator", "camera", "event"] as const;

/**
 * Tokens a file name template may use: the folder ones, plus the time of the shot, the file's
 * number within its place (`{nr}`, `{nr:4}` → 0007) and its original name without extension.
 * The extension is always kept.
 */
export const FILE_NAME_TOKENS = [...TEMPLATE_TOKENS, "time", "nr", "original"] as const;

/** Keep the camera's own file names. */
export const KEEP_FILE_NAMES = "{original}";

/** True if every `{token}` in the template is a known one. */
export function isValidTemplate(template: string, tokens: readonly string[] = TEMPLATE_TOKENS): boolean {
  const known = new Set<string>(tokens);
  return [...template.matchAll(/\{([a-zA-Z]+)(?::\d)?\}/g)].every((m) => known.has(m[1]!)) && template.trim().length > 0;
}

/** A file name template must tell files apart: with a counter, or the original name. */
export function fileNameTemplateProblem(template: string): "invalid" | "not-unique" | null {
  if (!isValidTemplate(template, FILE_NAME_TOKENS) || /[\\/]/.test(template)) return "invalid";
  if (!/\{(nr|original)(?::\d)?\}/.test(template)) return "not-unique";
  return null;
}

const TOKEN = /\{([a-zA-Z]+)(?::(\d))?\}/g;
const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f]/g;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

export function sanitizeSegment(segment: string): string {
  // NFC so "ș" is one character everywhere (macOS can hand back decomposed names).
  let out = segment.normalize("NFC").replace(ILLEGAL, "-").replace(/\s+/g, " ").trim();
  out = out.replace(/[. ]+$/, "");
  if (WINDOWS_RESERVED.test(out)) out = `${out}_`;
  return out.slice(0, 120);
}

/**
 * A name made safe to save as one file on Windows, macOS and Linux (an exported event type, a
 * phone report), or `fallback` when nothing usable is left. The caller adds the extension.
 */
export function safeFileName(name: string, fallback = "Shooty"): string {
  const out = sanitizeSegment(name);
  return /[^\s.-]/.test(out) ? out : fallback;
}

/** Renders a template into safe path segments (join them with the platform's separator). */
export function renderPathTemplate(template: string, vars: TemplateVars): string[] {
  return template
    .split(/[\\/]/)
    .map((segment) =>
      segment.replace(TOKEN, (_, name: string, width?: string) => {
        if (!(name in vars)) throw new Error(`Unknown template token {${name}}`);
        const value = vars[name];
        if (value === undefined) return "";
        if ((name === "seq" || name === "nr") && typeof value === "number") return String(value).padStart(Number(width ?? (name === "nr" ? 1 : 2)), "0");
        return String(value);
      }),
    )
    .map(sanitizeSegment)
    .filter((segment) => segment.length > 0 && segment !== "-");
}

/** `YYYY-MM-DD` of an instant in the given UTC offset. */
export function formatLocalDate(epochMs: number, utcOffsetMinutes: number): string {
  if (!Number.isFinite(epochMs)) return "";
  return new Date(epochMs + utcOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

/**
 * A new name for a file, without its extension (the caller keeps the original one).
 * Unknown values come out empty; separators left dangling by them are tidied away.
 */
export function renderFileName(template: string, vars: TemplateVars): string {
  const [name] = renderPathTemplate(template.replace(/[\\/]/g, "-"), vars);
  // "2026_" + "" + "_7" → "2026_7"; "Sf. Nicolae" stays as it is.
  const tidy = (name ?? "").replace(/([_-])(?:\s*[_-])+/g, "$1").replace(/^[\s_\-.]+|[\s_\-.]+$/g, "");
  return sanitizeSegment(tidy) || String(vars.original ?? "file");
}
