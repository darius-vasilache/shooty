import type { ReactNode } from "react";
import type { IconName } from "./Icon";
import type { Page } from "./themes";

/**
 * What a menu holds, whatever it looks like: rows (a setting and its value), free content (a
 * name field, the character), and the page's main action. Each camera style lays these out its
 * own way: pages of six or seven rows with numbers, a value column, a help line…
 */
export type Item =
  | { kind: "row"; key: string; label: string; value?: string; help?: string; selected?: boolean; disabled?: boolean; onPress?(): void; /** One of several to pick from: shows ✓ when picked, no ›. */ choice?: boolean; /** Held down: more actions, opened where the finger was (screen y). */ onLongPress?(y: number): void; /** A button of its own at the right end (Send). */ trailing?: { label: string; icon: import("./Icon").IconName; onPress(): void } }
  | { kind: "node"; key: string; node: ReactNode; /** How many rows it takes on a paged menu. */ rows?: number };

export interface MenuPage {
  key: Page;
  title: string;
  icon: IconName;
  items: Item[];
  /** The page's main action (Start), drawn the camera's way. */
  action?: { label: string; onPress(): void };
  /** A tab that opens its own screen straight away instead of a list (Sync). */
  open?(): void;
}

/** Splits rows into pages of `size`, as cameras do; free content counts as its rows. */
export function paginate(items: Item[], size: number): Item[][] {
  const pages: Item[][] = [];
  let page: Item[] = [];
  let used = 0;
  for (const item of items) {
    const n = item.kind === "node" ? (item.rows ?? 3) : 1;
    if (used + n > size && page.length) {
      pages.push(page);
      page = [];
      used = 0;
    }
    page.push(item);
    used += n;
  }
  if (page.length || !pages.length) pages.push(page);
  return pages;
}
