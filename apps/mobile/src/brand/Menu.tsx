import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { cased, useBrand } from "./Theme";
import type { Page } from "./themes";

/**
 * A menu the way the main camera shows one: Canon-style tabs across the top with numbered pages,
 * a rail of icons on the left (Sony, Nikon, Fujifilm, Panasonic style), or Shooty's own quiet
 * list. The pages and what's on them are the same in all of them.
 */
export interface MenuPage {
  key: Page;
  title: string;
  icon: IconName;
  content: ReactNode;
}

export function Menu({ pages, initial, footer }: { pages: MenuPage[]; initial?: Page; footer?: ReactNode }) {
  const theme = useBrand();
  const [current, setCurrent] = useState<Page>(initial ?? pages[0]!.key);
  const page = pages.find((p) => p.key === current) ?? pages[0]!;
  const c = theme.color;

  if (theme.layout === "shooty") {
    return (
      <View style={[styles.flex, { backgroundColor: c.bg }]}>
        <ScrollView style={styles.flex} contentContainerStyle={styles.shootyBody}>
          {pages.map((p) => (
            <View key={p.key} style={styles.shootySection}>
              <Text style={[styles.shootyLabel, { color: c.fg2, fontFamily: theme.font.label }]}>{p.title.toUpperCase()}</Text>
              {p.content}
            </View>
          ))}
        </ScrollView>
        {footer}
      </View>
    );
  }

  if (theme.layout === "tabs-top") {
    const index = pages.indexOf(page);
    return (
      <View style={[styles.flex, { backgroundColor: c.bg }]}>
        <View style={[styles.tabs, { borderBottomColor: c.page[page.key] }]}>
          {pages.map((p) => {
            const on = p.key === page.key;
            return (
              <Pressable
                key={p.key}
                accessibilityRole="tab"
                accessibilityLabel={p.title}
                accessibilityState={{ selected: on }}
                onPress={() => setCurrent(p.key)}
                style={[styles.tab, { backgroundColor: on ? c.page[p.key] : c.panel }]}
              >
                <Icon name={p.icon} size={20} color={on ? "#FFFFFF" : c.page[p.key]} />
              </Pressable>
            );
          })}
        </View>
        <View style={styles.tabHead}>
          <Text style={[styles.tabTitle, { color: c.fg, fontFamily: theme.font.display }]}>{page.title}</Text>
          {/* Numbered pages, as cameras number theirs. */}
          <View style={styles.dots}>
            {pages.map((p, i) => (
              <Text key={p.key} style={[styles.dot, { color: i === index ? c.page[page.key] : c.fg3, fontFamily: theme.font.numbers }]}>
                {i + 1}
              </Text>
            ))}
          </View>
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
          {page.content}
        </ScrollView>
        {footer}
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <View style={[styles.railHead, { backgroundColor: c.panel, borderBottomColor: c.line }]}>
        <View style={[styles.railMark, { backgroundColor: c.page[page.key] }]} />
        <Text style={[styles.railTitle, { color: c.fg, fontFamily: theme.font.display }]}>{cased(theme, page.title)}</Text>
      </View>
      <View style={[styles.flex, styles.row]}>
        <View style={[styles.rail, { backgroundColor: c.panel, borderRightColor: c.line }]}>
          {pages.map((p) => {
            const on = p.key === page.key;
            return (
              <Pressable
                key={p.key}
                accessibilityRole="tab"
                accessibilityLabel={p.title}
                accessibilityState={{ selected: on }}
                onPress={() => setCurrent(p.key)}
                style={[styles.railItem, on && { backgroundColor: theme.selection === "fill" ? c.accent : c.bg }]}
              >
                {on && theme.selection !== "fill" && <View style={[styles.railEdge, { backgroundColor: c.accent }]} />}
                <Icon name={p.icon} size={22} color={on ? (theme.selection === "fill" ? c.onAccent : c.accent) : c.fg2} />
              </Pressable>
            );
          })}
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
          {page.content}
        </ScrollView>
      </View>
      {footer}
    </View>
  );
}

/** A menu row: label, its value on the right, a chevron when it opens something. */
export function MenuRow({
  label,
  value,
  detail,
  selected,
  onPress,
  chevron,
  icon,
}: {
  label: string;
  value?: string;
  detail?: string;
  selected?: boolean;
  onPress?(): void;
  chevron?: boolean;
  icon?: IconName;
}) {
  const theme = useBrand();
  const c = theme.color;
  const on = !!selected;
  const filled = on && theme.selection === "fill";
  const fg = filled ? c.onAccent : c.fg;
  const body = (
    <View
      style={[
        styles.menuRow,
        { borderBottomColor: c.line, borderRadius: theme.radius },
        filled && { backgroundColor: c.accent },
        on && theme.selection === "bar" && { backgroundColor: c.panel, borderLeftColor: c.accent, borderLeftWidth: 4 },
        on && theme.selection === "frame" && { borderColor: c.accent, borderWidth: 1 },
      ]}
    >
      {icon && <Icon name={icon} size={18} color={filled ? c.onAccent : c.fg2} />}
      <View style={styles.flex}>
        <Text style={[styles.menuLabel, { color: fg, fontFamily: on ? theme.font.menuBold : theme.font.menu }]}>{cased(theme, label)}</Text>
        {detail ? <Text style={[styles.menuDetail, { color: filled ? c.onAccent : c.fg2, fontFamily: theme.font.menu }]}>{detail}</Text> : null}
      </View>
      {value ? <Text style={[styles.menuValue, { color: filled ? c.onAccent : c.fg2, fontFamily: theme.font.menuBold }]}>{cased(theme, value)}</Text> : null}
      {chevron && <Icon name="chevron" size={16} color={filled ? c.onAccent : c.fg3} />}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.6 }}>
      {body}
    </Pressable>
  );
}

/** A small heading inside a page. */
export function MenuNote({ children }: { children: string }) {
  const theme = useBrand();
  return <Text style={[styles.note, { color: theme.color.fg2, fontFamily: theme.font.menu }]}>{children}</Text>;
}

/** The page's main action: the theme's accent, its type, its corners. */
export function MenuButton({ children, onPress, icon, disabled }: { children: string; onPress(): void; icon?: IconName; disabled?: boolean }) {
  const theme = useBrand();
  const c = theme.color;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: c.accent, borderRadius: theme.radius }, (pressed || disabled) && { opacity: disabled ? 0.35 : 0.7 }]}
    >
      <Text style={[styles.buttonText, { color: c.onAccent, fontFamily: theme.font.display }]}>{theme.id === "shooty" || theme.upper ? children.toLocaleUpperCase() : children}</Text>
      {icon ? <Icon name={icon} size={20} color={c.onAccent} /> : <Text style={[styles.buttonText, { color: c.onAccent, fontFamily: theme.font.display }]}>→</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row" },
  body: { padding: 16, gap: 2 },
  shootyBody: { padding: 24, gap: 32 },
  shootySection: { gap: 8 },
  shootyLabel: { fontSize: 13, letterSpacing: 1.5 },
  tabs: { flexDirection: "row", borderBottomWidth: 3 },
  tab: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", marginRight: 2 },
  tabHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  tabTitle: { fontSize: 22 },
  dots: { flexDirection: "row", gap: 8 },
  dot: { fontSize: 14 },
  railHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, height: 48, borderBottomWidth: 1 },
  railMark: { width: 4, height: 22 },
  railTitle: { fontSize: 20 },
  rail: { width: 64, borderRightWidth: 1, paddingTop: 4 },
  railItem: { height: 58, alignItems: "center", justifyContent: "center" },
  railEdge: { position: "absolute", left: 0, top: 8, bottom: 8, width: 3 },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  menuLabel: { fontSize: 17 },
  menuDetail: { fontSize: 13, marginTop: 2 },
  menuValue: { fontSize: 15 },
  note: { fontSize: 14, lineHeight: 20, paddingVertical: 8 },
  button: { minHeight: 56, marginHorizontal: 16, marginVertical: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  buttonText: { fontSize: 16 },
});
