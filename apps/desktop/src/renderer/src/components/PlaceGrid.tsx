import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Render only the rows around the viewport. Measurements use the grid's own
 * CSS pixels so the range also follows window resizing and display zoom. */
export function PlaceGrid({ ids, renderTile, label }: {
  ids: readonly string[];
  renderTile(id: string): ReactNode;
  label: string;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const el = viewport.current!;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const gap = 3;
  const cols = Math.max(1, Math.floor((size.width + gap) / (150 + gap)));
  const row = ((size.width - (cols - 1) * gap) / cols) * 2 / 3 + gap;
  const height = Math.max(0, Math.ceil(ids.length / cols) * row - gap);
  const scroll = Math.min(top, Math.max(0, height - size.height));
  const first = Math.max(0, Math.floor(scroll / row) - 2);
  const end = Math.ceil((scroll + size.height) / row) + 2;
  return (
    <div className="place-viewport" ref={viewport} role="region" aria-label={label} tabIndex={0} onScroll={(e) => setTop(e.currentTarget.scrollTop)}>
      <div style={{ height, position: "relative" }}>
        <div className="tiles place-window" style={{ top: first * row, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {ids.slice(first * cols, end * cols).map(renderTile)}
        </div>
      </div>
    </div>
  );
}
