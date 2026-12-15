import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/* ---------------------------------------------------------------- icons */

const paths: Record<string, ReactNode> = {
  folder: <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l1.8 2h9A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />,
  file: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  film: (
    <>
      <rect x="3.5" y="5" width="17" height="14" />
      <path d="M7.5 5v14M16.5 5v14M3.5 9.5h4M3.5 14.5h4M16.5 9.5h4M16.5 14.5h4" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </>
  ),
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
  // Marks: a flag for "pick", the same flag struck through for "reject", and a star.
  flag: (
    <>
      <path d="M5.5 21V3.5" />
      <path className="fillable" d="M5.5 4h12l-2.6 4.25L17.5 12.5h-12z" />
    </>
  ),
  "flag-off": (
    <>
      <path d="M5.5 21V3.5" />
      <path className="fillable" d="M5.5 4h12l-2.6 4.25L17.5 12.5h-12z" />
      <path d="M3 2.5l18 19" />
    </>
  ),
  star: <path className="fillable" d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

/* --------------------------------------------------------------- motion */

/** True when the system or Shooty's own setting asks for less motion. */
export function useReducedMotion(): boolean {
  const query = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const read = () => Boolean(query?.matches) || document.documentElement.dataset.motion === "reduced";
  const [reduced, setReduced] = useState(read);
  useEffect(() => {
    const update = () => setReduced(read());
    query?.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
    return () => {
      query?.removeEventListener("change", update);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return reduced;
}

/** A display line that types itself in, letter by letter. Words never break apart. */
export function Reveal({
  text,
  as: Tag = "span",
  className = "",
  delay = 0,
  style,
}: {
  text: string;
  as?: "span" | "h1" | "h2" | "h3" | "div";
  className?: string;
  delay?: number;
  style?: CSSProperties;
}) {
  let index = 0;
  const words = text.split(" ");
  return (
    <Tag className={`reveal ${className}`} aria-label={text} style={{ ...style, ["--d" as string]: `${delay}ms` }}>
      {words.map((word, w) => (
        <span key={w} aria-hidden="true">
          <span className="w">
            {[...word].map((ch, c) => (
              <span key={c} className="ch" style={{ ["--i" as string]: index++ }}>
                {ch}
              </span>
            ))}
          </span>
          {w < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}

/** Counts from 0 to `value` once, then follows `value` without animating. */
export function useCountUp(value: number, duration = 1100): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const started = useRef(false);
  useEffect(() => {
    if (reduced || started.current) {
      setShown(value);
      return;
    }
    started.current = true;
    let frame = 0;
    const t0 = performance.now() + 120;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / duration));
      setShown(Math.round(value * (1 - (1 - p) ** 4)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);
  return shown;
}

/* -------------------------------------------------------------- buttons */

type Variant = "primary" | "secondary" | "text" | "danger";

export function Button({
  variant = "secondary",
  icon,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: IconName }) {
  return (
    <button type="button" {...rest} className={`btn btn-${variant} ${className ?? ""}`}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** A plain text action with a typed arrow: "Change ›". */
export function TextAction({ children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`typed ${className ?? ""}`}>
      {children}
    </button>
  );
}

export function IconButton({ icon, label, size = 18, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; size?: number }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={`icon-btn ${rest.className ?? ""}`}>
      <Icon name={icon} size={size} />
    </button>
  );
}

/* ------------------------------------------------------------- controls */

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange(v: boolean): void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

/** Text options with an underline under the chosen one. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange(value: T): void;
  label: string;
}) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  /** A second line, e.g. an example path. */
  hint?: string;
}

/**
 * Where a popup list goes: below its anchor, or above when there's more room there. Fixed to the
 * window (so scrolling panels can't clip it) and corrected for page zoom: rects come in screen
 * pixels, but a fixed box on a zoomed page is zoomed again.
 */
function popupBox(anchor: DOMRect, rows: number, minWidth = 0): { placement: "below" | "above"; style: CSSProperties } {
  const margin = 12;
  const needed = Math.min(rows * 58 + 14, 360);
  const spaceBelow = window.innerHeight - anchor.bottom - margin;
  const spaceAbove = anchor.top - margin - 44;
  const above = spaceBelow < needed && spaceAbove > spaceBelow;
  const width = Math.min(Math.max(anchor.width + 24, minWidth), window.innerWidth - 2 * margin);
  const left = Math.min(Math.max(margin, anchor.left - 12), window.innerWidth - width - margin);
  const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  const z = (n: number) => n / zoom;
  return {
    placement: above ? "above" : "below",
    style: above
      ? { left: z(left), width: z(width), bottom: z(window.innerHeight - anchor.top + 6), maxHeight: z(Math.min(360 * zoom, spaceAbove)) }
      : { left: z(left), width: z(width), top: z(anchor.bottom + 6), maxHeight: z(Math.min(360 * zoom, spaceBelow)) },
  };
}

/**
 * Closes a popup on a click outside it, on resize, and when its anchor moves (the page scrolled
 * under it). Scroll events alone aren't enough: a trackpad keeps scrolling a moment after a click.
 */
function useDismiss(
  open: boolean,
  inside: Array<React.RefObject<HTMLElement | null>>,
  anchor: React.RefObject<HTMLElement | null>,
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const within = (target: EventTarget | null) => target instanceof Node && inside.some((r) => r.current?.contains(target));
    const start = anchor.current?.getBoundingClientRect();
    const onPointer = (e: PointerEvent) => {
      if (!within(e.target)) close();
    };
    const onScroll = (e: Event) => {
      if (within(e.target)) return;
      const now = anchor.current?.getBoundingClientRect();
      if (!start || !now || Math.abs(now.top - start.top) > 2 || Math.abs(now.left - start.left) > 2) close();
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, close]);
}

/**
 * Our own dropdown: the native one renders white and blue on Windows.
 * Keyboard: Enter / Space / ↓ open; ↑ ↓ Home End move; Enter picks; Esc and Tab close.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<SelectOption<T>>;
  onChange(value: T): void;
  label: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [placement, setPlacement] = useState<"below" | "above">("below");
  const [box, setBox] = useState<CSSProperties>({});
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[selectedIndex];

  const close = useCallback((focus = true) => {
    setOpen(false);
    if (focus) button.current?.focus();
  }, []);

  useLayoutEffect(() => {
    if (!open || !button.current) return;
    const { placement: where, style } = popupBox(button.current.getBoundingClientRect(), options.length);
    setPlacement(where);
    setBox(style);
  }, [open, options.length]);

  useDismiss(open, [root, list], button, () => close(false));

  const pick = (index: number) => {
    const option = options[index];
    if (option) onChange(option.value);
    close();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        setActive(selectedIndex);
        setOpen(true);
      }
      return;
    }
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]!);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  return (
    <div className={`select ${open ? "open" : ""}`} ref={root}>
      <button
        ref={button}
        type="button"
        className="select-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${current?.label ?? ""}`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => {
          setActive(selectedIndex);
          setOpen(!open);
        }}
        onKeyDown={onKeyDown}
      >
        <span className="select-value">{current?.label}</span>
        <Icon name="chevron" size={14} />
      </button>
      {createPortal(
        <div ref={list} className={`listbox ${placement}`} style={box} role="listbox" id={`${id}-list`} aria-label={label} hidden={!open}>
          {options.map((o, i) => (
            <div
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={o.value === value}
              className={`option ${i === active ? "active" : ""}`}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(i)}
            >
              <div className="option-text">
                <span>{o.label}</span>
                {o.hint && <span className="meta hint-path">{o.hint}</span>}
              </div>
              <Icon name="check" size={14} />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** A range slider: thin line, square thumb. The value is shown by the caller. */
export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  label,
  minLabel,
  maxLabel,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange(value: number): void;
  label: string;
  minLabel: string;
  maxLabel: string;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div className="slider">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        style={{ ["--fill" as string]: `${fill}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="ticks">
        <span className="label">{minLabel}</span>
        <span className="label">{maxLabel}</span>
      </div>
    </div>
  );
}

export function ProgressLine({ value }: { value: number | null }) {
  return (
    <div
      className={`progress ${value === null ? "indeterminate" : ""}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value === null ? undefined : Math.round(value * 100)}
    >
      <i style={value === null ? undefined : { width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

/* ------------------------------------------------------- dialogs, sheets */

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside `container`, closes on Esc, and gives focus back when it closes. */
export function useDialog(open: boolean, onClose: () => void) {
  const container = useRef<HTMLDivElement>(null);
  // The latest close handler, read when a key is pressed. Callers often pass a new function on
  // every render; depending on it would re-run the effect and pull focus back to the first field
  // after each keystroke.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const node = container.current;
    const first = node?.querySelector<HTMLElement>("[data-autofocus]") ?? node?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
      } else if (e.key === "Tab" && node) {
        const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[hidden]"));
        if (!items.length) return;
        const firstItem = items[0]!;
        const lastItem = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === firstItem) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          firstItem.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);
  return container;
}

export function Modal({ open, onClose, labelledBy, children }: { open: boolean; onClose(): void; labelledBy: string; children: ReactNode }) {
  const ref = useDialog(open, onClose);
  if (!open) return null;
  return (
    <div className="modal-layer">
      <div className="scrim" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy} ref={ref}>
        {children}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- menu */

export interface MenuItem {
  label: string;
  /** A second, quieter line. */
  hint?: string;
  onSelect?: () => void;
  /** Opens a second list in place of this one ("Merge with…"). */
  items?: MenuItem[];
  danger?: boolean;
  disabled?: boolean;
  /** Shows a tick: the current choice. */
  checked?: boolean;
}

/**
 * The list behind a menu button or a right click. Keyboard: ↑ ↓ move; Enter picks; → or Enter
 * opens a second list; ← or Esc goes back; Esc closes.
 */
function MenuPopup({
  open,
  anchor,
  items,
  label,
  backLabel,
  onClose,
  inside,
}: {
  open: boolean;
  /** Where to open: a button's rect, or a 1×1 rect at the mouse. */
  anchor: DOMRect | null;
  items: MenuItem[];
  label: string;
  backLabel: string;
  onClose(focusBack: boolean): void;
  /** Elements that count as "inside" (the button that opened it). */
  inside?: React.RefObject<HTMLElement | null>;
}) {
  const id = useId();
  const [stack, setStack] = useState<MenuItem[][]>([]);
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<CSSProperties>({});
  const [placement, setPlacement] = useState<"below" | "above">("below");
  const list = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const current = stack[stack.length - 1] ?? items;
  const nested = stack.length > 0;
  const back: MenuItem = { label: `‹ ${backLabel}` };
  const rows: MenuItem[] = nested ? [back, ...current] : current;

  useEffect(() => {
    if (!open) {
      setStack([]);
      setActive(0);
    }
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !anchor) return;
    const { placement: where, style } = popupBox(anchor, rows.length, 260);
    setPlacement(where);
    setBox(style);
  }, [open, anchor, rows.length]);

  useEffect(() => {
    if (open) list.current?.focus();
  }, [open, stack.length]);

  useDismiss(open, inside ? [inside, list] : [list], inside ?? anchorRef, () => onClose(false));

  const choose = (item: MenuItem | undefined) => {
    if (!item || item.disabled) return;
    if (item === back) {
      setStack((s) => s.slice(0, -1));
      setActive(0);
    } else if (item.items) {
      setStack((s) => [...s, item.items!]);
      setActive(0);
    } else {
      onClose(true);
      item.onSelect?.();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const last = rows.length - 1;
    if (e.key === "ArrowDown") setActive((a) => Math.min(last, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Enter" || e.key === " " || (e.key === "ArrowRight" && rows[active]?.items)) choose(rows[active]);
    else if (e.key === "ArrowLeft" && nested) setStack((s) => s.slice(0, -1));
    else if (e.key === "Escape") {
      if (nested) setStack((s) => s.slice(0, -1));
      else onClose(true);
    } else if (e.key === "Tab") onClose(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return createPortal(
    <div
      ref={list}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      className={`listbox menu ${placement}`}
      style={box}
      hidden={!open}
      aria-activedescendant={open ? `${id}-${active}` : undefined}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
    >
      {rows.map((item, i) => (
        <div
          key={`${stack.length}-${i}`}
          id={`${id}-${i}`}
          role={item.checked === undefined ? "menuitem" : "menuitemradio"}
          aria-checked={item.checked === undefined ? undefined : item.checked}
          aria-disabled={item.disabled || undefined}
          className={`option ${i === active ? "active" : ""} ${item.danger ? "danger" : ""} ${item.disabled ? "disabled" : ""}`}
          onPointerEnter={() => setActive(i)}
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => choose(item)}
        >
          <div className="option-text">
            <span>{item.label}</span>
            {item.hint && <span className="meta hint-path">{item.hint}</span>}
          </div>
          {item.items ? <span aria-hidden="true">›</span> : item.checked ? <Icon name="check" size={14} /> : null}
        </div>
      ))}
    </div>,
    document.body,
  );
}

/** A button that opens a list of actions. */
export function Menu({
  label,
  trigger,
  items,
  className = "",
  title,
  backLabel,
}: {
  label: string;
  trigger: ReactNode;
  items: MenuItem[];
  className?: string;
  title?: string;
  /** The word on the row that leaves a second list ("Back"). */
  backLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const show = () => {
    setAnchor(button.current?.getBoundingClientRect() ?? null);
    setOpen(true);
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        className={className}
        aria-label={label}
        title={title ?? label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            show();
          }
        }}
      >
        {trigger}
      </button>
      <MenuPopup
        open={open}
        anchor={anchor}
        items={items}
        label={label}
        backLabel={backLabel}
        inside={button}
        onClose={(focusBack) => {
          setOpen(false);
          if (focusBack) button.current?.focus();
        }}
      />
    </>
  );
}

/** A menu at the mouse (right click) or at an element (Shift+F10, the context-menu key). */
export function ContextMenu({
  at,
  items,
  label,
  backLabel,
  onClose,
}: {
  at: { x: number; y: number } | null;
  items: MenuItem[];
  label: string;
  backLabel: string;
  onClose(): void;
}) {
  // A stable rect: a new one every render would re-place the menu forever.
  const anchor = useMemo(() => (at ? new DOMRect(at.x, at.y, 1, 1) : null), [at]);
  return <MenuPopup open={at !== null} anchor={anchor} items={items} label={label} backLabel={backLabel} onClose={onClose} />;
}
