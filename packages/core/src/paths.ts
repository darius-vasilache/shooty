/**
 * Folder templates such as `{date}/{seq} - {place}/{operator}`.
 *
 * Tokens: any key of the `vars` object. `{seq}` is zero-padded to two digits;
 * `{seq:3}` pads to three. Each rendered segment is made safe for Windows,
 * macOS and Linux file systems.
 */
export type TemplateVars = Record<string, string | number | undefined>;

/** Tokens a folder template may use. */
export const TEMPLATE_TOKENS = ["date", "seq", "place", "operator", "camera"] as const;

/** True if every `{token}` in the template is a known one. */
export function isValidTemplate(template: string): boolean {
  const known = new Set<string>(TEMPLATE_TOKENS);
  return [...template.matchAll(/\{([a-zA-Z]+)(?::\d)?\}/g)].every((m) => known.has(m[1]!)) && template.trim().length > 0;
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

/** Renders a template into safe path segments (join them with the platform's separator). */
export function renderPathTemplate(template: string, vars: TemplateVars): string[] {
  return template
    .split(/[\\/]/)
    .map((segment) =>
      segment.replace(TOKEN, (_, name: string, width?: string) => {
        if (!(name in vars)) throw new Error(`Unknown template token {${name}}`);
        const value = vars[name];
        if (value === undefined) return "";
        if (name === "seq" && typeof value === "number") return String(value).padStart(Number(width ?? 2), "0");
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
