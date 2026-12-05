import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon } from "./Icon";
import { cased, useBrand } from "./Theme";
import type { Tile } from "./types";

/**
 * The quick menu at the bottom of the live view, the way each camera draws its own:
 *
 * - Canon Q: square tiles five to a row, framed in white, the current one in amber; its name
 *   above, boxed key hints below.
 * - Nikon i menu: two rows of six, the current tile framed in yellow, its name and value on top.
 * - Sony Fn: two rows of six, the current cell filled orange; name on the left, value on the right.
 * - Fujifilm Q: a 4 × 4 grid, the current tile lit, its name along the bottom.
 * - Panasonic Q: one strip of icons, the current one raised in blue, its name above.
 * - Shooty: four large tiles.
 *
 * A tap picks the tile (and does what it does); empty slots stay empty, as on a camera.
 */
export function Quick({ tiles }: { tiles: Tile[] }) {
  const theme = useBrand();
  const c = theme.color;
  const [current, setCurrent] = useState(tiles[0]?.key ?? "");
  const at = tiles.find((t) => t.key === current) ?? tiles[0]!;
  const pick = (t: Tile) => {
    setCurrent(t.key);
    t.onPress?.();
  };
  const id = theme.id;

  if (id === "shooty") {
    const actions = tiles.filter((t) => t.onPress);
    return (
      <View style={styles.shooty}>
        {actions.map((t) => (
          <Pressable key={t.key} accessibilityRole="button" accessibilityLabel={t.label} onPress={() => pick(t)} style={({ pressed }) => [styles.shootyTile, { backgroundColor: t.tone === "rec" ? c.rec : c.panel, borderColor: c.line }, pressed && { opacity: 0.7 }]}>
            <Icon name={t.icon} size={24} color={t.tone === "rec" ? "#fff" : c.fg} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.shootyText, { color: t.tone === "rec" ? "#fff" : c.fg2, fontFamily: theme.font.menu }]}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  const columns = id === "canon" ? 5 : id === "fujifilm" ? 4 : id === "panasonic" ? tiles.length : 6;
  const slots = id === "canon" ? 10 : id === "fujifilm" ? 16 : id === "panasonic" ? tiles.length : 12;
  const cells: Array<Tile | null> = [...tiles, ...Array.from({ length: Math.max(0, slots - tiles.length) }, () => null)];
  const rows: Array<Array<Tile | null>> = [];
  for (let i = 0; i < cells.length; i += columns) rows.push(cells.slice(i, i + columns));

  const cell = (t: Tile | null, i: number) => {
    const on = !!t && t.key === at.key;
    const rec = t?.tone === "rec";
    const frame =
      id === "canon"
        ? { borderColor: on ? "#F0A020" : "#CFCFCF", borderWidth: on ? 3 : 1, backgroundColor: "#0B0B0B" }
        : id === "nikon"
          ? { borderColor: on ? c.accent : "#3A3A3A", borderWidth: on ? 3 : 1, backgroundColor: "#141414" }
          : id === "sony"
            ? { backgroundColor: on ? c.accent : "#1E1E1E", borderColor: "#000", borderWidth: 1 }
            : id === "fujifilm"
              ? { backgroundColor: on ? "#E4E4E4" : "rgba(40,40,40,0.92)", borderColor: "#111", borderWidth: 1 }
              : { backgroundColor: on ? c.accent : c.panel, borderColor: c.line, borderWidth: 1, transform: [{ translateY: on ? -8 : 0 }] };
    const fg = on && (id === "sony" || id === "panasonic") ? "#fff" : on && id === "fujifilm" ? "#111" : rec ? c.rec : t?.tone === "off" ? c.fg3 : "#fff";
    return (
      <Pressable
        key={t?.key ?? `empty-${i}`}
        disabled={!t}
        accessibilityRole="button"
        accessibilityLabel={t ? (t.value ? `${t.label}: ${t.value}` : t.label) : undefined}
        onPress={() => t && pick(t)}
        style={[styles.cell, id === "panasonic" && styles.cellWide, id === "fujifilm" && styles.cellFuji, frame, { borderRadius: id === "canon" ? 4 : theme.radius }]}
      >
        {t && (
          <>
            <Icon name={t.icon} size={id === "fujifilm" ? 20 : 22} color={fg} />
            {t.value !== undefined && id !== "sony" ? <Text style={[styles.cellValue, { color: fg, fontFamily: theme.font.numbers }]}>{t.value}</Text> : null}
          </>
        )}
      </Pressable>
    );
  };

  const name = cased(theme, at.label);
  return (
    <View style={[styles.panel, id === "fujifilm" && styles.fujiPanel]}>
      {/* What the current tile is, where each camera says it. */}
      {id === "sony" ? (
        <View style={styles.sonyHead}>
          <Text style={[styles.headName, { color: "#fff", fontFamily: theme.font.menu }]}>{name}</Text>
          {at.value ? <Text style={[styles.headValue, { color: c.accent, fontFamily: theme.font.menuBold }]}>{at.value}</Text> : null}
        </View>
      ) : id !== "fujifilm" ? (
        <View style={styles.head}>
          <Text style={[styles.headName, { color: id === "nikon" ? c.accent : "#fff", fontFamily: theme.font.menuBold }]}>{name}</Text>
          {at.value ? <Text style={[styles.headValue, { color: "#fff", fontFamily: theme.font.numbers }]}>{at.value}</Text> : null}
        </View>
      ) : null}
      <View style={[styles.grid, id === "panasonic" && styles.strip]}>
        {rows.map((r, ri) => (
          <View key={ri} style={styles.gridRow}>
            {r.map((t, ci) => cell(t, ri * columns + ci))}
          </View>
        ))}
      </View>
      {id === "fujifilm" && (
        <Text style={[styles.fujiName, { color: "#fff", fontFamily: theme.font.menuBold }]}>
          {at.label.toLocaleUpperCase()}
          {at.value ? `  ${at.value}` : ""}
        </Text>
      )}
      {id === "canon" && (
        <View style={styles.canonFoot}>
          <View style={styles.keyCap}>
            <Text style={[styles.keyText, { fontFamily: theme.font.menuBold }]}>Q</Text>
          </View>
          <View style={styles.keyCap}>
            <Text style={[styles.keyText, { fontFamily: theme.font.menuBold }]}>MENU</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 6 },
  fujiPanel: { gap: 8 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 4 },
  sonyHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6, paddingVertical: 4, backgroundColor: "#111" },
  headName: { fontSize: 17 },
  headValue: { fontSize: 17 },
  grid: { gap: 4 },
  strip: { paddingTop: 10 },
  gridRow: { flexDirection: "row", gap: 4 },
  cell: { flex: 1, aspectRatio: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  cellWide: { aspectRatio: 0.9 },
  // Fujifilm's 4 × 4 is wide and low, over the bottom of the picture.
  cellFuji: { aspectRatio: 2 },
  cellValue: { fontSize: 13 },
  fujiName: { fontSize: 15, textAlign: "center", letterSpacing: 1 },
  canonFoot: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 2 },
  keyCap: { borderWidth: 1, borderColor: "#BDBDBD", borderRadius: 3, paddingHorizontal: 6, paddingVertical: 1 },
  keyText: { color: "#BDBDBD", fontSize: 12 },
  shooty: { flexDirection: "row", gap: 8 },
  shootyTile: { flex: 1, height: 84, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 4, borderWidth: StyleSheet.hairlineWidth },
  shootyText: { fontSize: 13 },
});
