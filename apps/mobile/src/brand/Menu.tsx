import { useMemo, useRef, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useReducedMotion } from "../motion";
import { Icon, type IconName } from "./Icon";
import { cased, useBrand } from "./Theme";
import type { BrandTheme } from "./themes";
import { paginate, type Item, type MenuPage } from "./types";

/**
 * The app's menu, built the way the main camera builds its own (see docs/PHONE-LOOKS.md):
 *
 * - Canon: icon tabs across the top, the current one a red box; page numbers under them; six
 *   rows a page with the value in a second column; a red frame for the cursor; a help line.
 * - Nikon: a column of icons on the left (the current one on a tan block), the page's name
 *   centred in capitals; every row a label cell and a value cell; yellow cursor, amber value.
 * - Sony: category icons on top, the page title with "‹ 2/4 ›"; numbered choices ①②③; an
 *   orange bar for the cursor; page squares and key hints at the bottom.
 * - Fujifilm: a column of categories on the left, a title bar in capitals with the page count;
 *   a light bar for the cursor; BACK / SET at the bottom.
 * - Panasonic: tab icons and, next to them, the tab's page numbers, both on the left; rows with
 *   values; a blue cursor.
 * - Shooty (any other camera): one quiet list, sections under small labels.
 *
 * What's on each page, and what each row does, is the same everywhere.
 */
export function Menu({ pages, initial }: { pages: MenuPage[]; initial?: MenuPage["key"] }) {
  const theme = useBrand();
  const c = theme.color;
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState(Math.max(0, pages.findIndex((p) => p.key === initial)));
  const [sub, setSub] = useState(0);
  const [cursor, setCursor] = useState<string | null>(null);
  const page = pages[tab] ?? pages[0]!;
  const subs = useMemo(() => paginate(page.items, PER_PAGE), [page]);
  const shown = Math.min(sub, subs.length - 1);
  const at = cursorOf(subs[shown] ?? [], cursor);
  const still = useReducedMotion();
  const pager = useRef<{ scrollTo(o: { x: number; animated?: boolean }): void } | null>(null);
  const go = (i: number) => {
    setTab(i);
    setSub(0);
  };
  const toSub = (i: number) => {
    setSub(i);
    pager.current?.scrollTo({ x: i * width, animated: !still });
  };
  const help = helpOf(at);
  const id = theme.id;
  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <Header theme={theme} title={page.title} count={subs.length} shown={shown} setSub={toSub} />
      {/* The pages side by side, like swiping between posts: you see both while you drag. */}
      <ScrollView
        key={page.key}
        ref={pager as never}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={styles.flex}
        onMomentumScrollEnd={(e) => setSub(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {subs.map((items, i) => (
          <ScrollView
            key={i}
            style={{ width }}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={id === "shooty" ? styles.shootyList : id === "nikon" ? styles.nikonList : styles.list}
          >
            <Items items={items} at={i === shown ? at : cursorOf(items, null)} setCursor={setCursor} numbered={id === "sony"} />
          </ScrollView>
        ))}
      </ScrollView>
      {/* The help line for the row under the cursor (cameras put it at the bottom). */}
      {help && id !== "shooty" ? <Text style={[styles.help, { color: c.fg2, borderTopColor: c.line, fontFamily: theme.font.menu }]}>{id === "nikon" ? `? ${help}` : help}</Text> : null}
      {/* The page's main action stays put above the tabs; only the list scrolls. */}
      {page.action ? <MenuButton onPress={page.action.onPress}>{page.action.label}</MenuButton> : null}
      <TabBar theme={theme} pages={pages} tab={tab} go={go} />
    </View>
  );
}

/** The same rows per page in every look: the pages are data, the look only draws them. */
const PER_PAGE = 6;

/** The cursor on a page: the row last tapped, else the chosen one. */
function cursorOf(items: Item[], cursor: string | null) {
  const rows = items.filter((i): i is Extract<Item, { kind: "row" }> => i.kind === "row");
  // No highlight by default on a page with nothing chosen: a lit row reads as "selected".
  return rows.find((r) => r.key === cursor) ?? rows.find((r) => r.selected);
}

/**
 * The top of a page, in the camera's way: Canon's page numbers, Nikon's centred capitals, Sony's
 * "‹ 1/2 ›", Fujifilm's title bar, Panasonic's boxed numbers, Shooty's small label.
 */
function Header({ theme, title, count, shown, setSub }: { theme: BrandTheme; title: string; count: number; shown: number; setSub(i: number): void }) {
  const c = theme.color;
  const nums = (boxed: boolean) => (
    <View style={styles.nums}>
      {Array.from({ length: count }, (_, i) => (
        <Pressable key={i} onPress={() => setSub(i)} hitSlop={4} style={[styles.num, i === shown && (boxed ? { borderColor: c.accent } : { backgroundColor: "#8C0F12" }), boxed && styles.numBoxed]}>
          <Text style={[styles.numText, { color: i === shown ? "#fff" : c.fg3, fontFamily: theme.font.menuBold }]}>{i + 1}</Text>
        </Pressable>
      ))}
    </View>
  );
  switch (theme.id) {
    case "canon":
      return (
        <View>
          <View style={styles.canonHead}>
            {nums(false)}
            <Text style={[styles.canonTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{title}</Text>
          </View>
          <View style={[styles.line3, { backgroundColor: c.accent }]} />
        </View>
      );
    case "nikon":
      return (
        <View style={[styles.nikonHeadRow, { borderBottomColor: "#5A5A5A" }]}>
          <Text style={[styles.nikonTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{title.toLocaleUpperCase()}</Text>
          {count > 1 ? nums(true) : null}
        </View>
      );
    case "sony":
      return (
        <View style={[styles.sonyHead, { borderBottomColor: c.line }]}>
          <Text style={[styles.sonyTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{title}</Text>
          <Text style={[styles.sonyCount, { color: c.fg2, fontFamily: theme.font.menu }]}>
            ‹ {shown + 1}/{count} ›
          </Text>
        </View>
      );
    case "fujifilm":
      return (
        <View style={styles.fujiHead}>
          <Text style={[styles.fujiTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{title.toLocaleUpperCase()}</Text>
          <Text style={[styles.fujiCount, { color: c.fg2, fontFamily: theme.font.menu }]}>
            {shown + 1}/{count}
          </Text>
        </View>
      );
    case "panasonic":
      return (
        <View style={[styles.lumixHead, { borderBottomColor: c.line }]}>
          <Text style={[styles.lumixTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{title.toLocaleUpperCase()}</Text>
          {nums(true)}
        </View>
      );
    default:
      return (
        <View style={styles.shootyHead}>
          <Text style={[styles.shootyTitle, { color: c.fg2, fontFamily: theme.font.label }]}>{title.toUpperCase()}</Text>
          {count > 1 ? nums(true) : null}
        </View>
      );
  }
}

const FUJI_TAGS: Record<string, string> = { shoot: "SHOOT", places: "PLACE", cameras: "CAM", sync: "SYNC", reports: "FILE", you: "SET UP" };

/**
 * The pages, always along the bottom where the thumb is, in every look: the camera's way of
 * marking the current one (Canon's red block, Nikon's tan, Sony's purple, Fujifilm's light tile
 * with names, Panasonic's blue, Shooty's red mark).
 */
function TabBar({ theme, pages, tab, go }: { theme: BrandTheme; pages: MenuPage[]; tab: number; go(i: number): void }) {
  const c = theme.color;
  const id = theme.id;
  const on: Record<string, string> = { canon: c.accent, nikon: "#C9B98F", sony: "#7A3E8E", fujifilm: "#E4E4E4", panasonic: c.accent };
  return (
    <View style={[styles.tabBar, { backgroundColor: id === "shooty" ? c.bg : "#000", borderTopColor: id === "canon" ? c.accent : c.line, borderTopWidth: id === "canon" ? 3 : StyleSheet.hairlineWidth }]}>
      {pages.map((p, i) => {
        const current = i === tab;
        const fill = id !== "shooty" && current ? on[id] : undefined;
        const ink = fill ? (id === "nikon" || id === "fujifilm" ? "#111" : "#fff") : current ? c.accent : c.fg2;
        return (
          <Pressable key={p.key} accessibilityRole="tab" accessibilityLabel={p.title} accessibilityState={{ selected: current }} onPress={() => (p.open ? p.open() : go(i))} style={[styles.tab, fill ? { backgroundColor: fill } : null]}>
            <Icon name={p.icon} size={22} color={ink} />
            {id === "fujifilm" || id === "shooty" ? (
              <Text numberOfLines={1} style={[styles.tabLabel, { color: ink, fontFamily: id === "shooty" ? theme.font.label : theme.font.menuBold }]}>
                {id === "fujifilm" ? FUJI_TAGS[p.key] : p.title.toUpperCase()}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ rows */

/** One row, the camera's way. Also used outside the menus (setup, report, sync). */
export function MenuRow({
  label,
  value: givenValue,
  detail,
  selected,
  onPress,
  chevron,
  icon,
  index,
  disabled,
  choice,
  picked,
  onLongPress,
  trailing,
}: {
  label: string;
  value?: string;
  detail?: string;
  selected?: boolean;
  onPress?(): void;
  chevron?: boolean;
  icon?: IconName;
  /** Sony numbers its choices ①②③. */
  index?: number;
  disabled?: boolean;
  /** One of several to pick from: ✓ on the picked one instead of ›. */
  choice?: boolean;
  picked?: boolean;
  onLongPress?(y: number): void;
  trailing?: { label: string; icon: IconName; onPress(): void };
}) {
  const theme = useBrand();
  const c = theme.color;
  const on = !!selected;
  const id = theme.id;
  const text = (s: string) => cased(theme, s);
  // What can be pressed shows it: a › at the end; rows that only tell something are quieter.
  let value = givenValue;
  const arrow = !choice && (!!chevron || (!!onPress && !value && !disabled));
  if (choice && picked && !value) value = "✓";
  // Marks are drawn as icons, never as characters (they'd show as emoji on some phones).
  const sym: IconName | null = value === "✓" ? "check" : value === "×" ? "close" : value === "◎" ? "shoot" : null;
  const quiet = !onPress && !on;
  let row: ReactNode;

  if (id === "canon") {
    row = (
      <View style={[styles.canonRow, on && { borderColor: c.accent, borderBottomColor: c.accent, backgroundColor: "#1A1A1A" }]}>
        {icon && <Icon name={icon} size={18} color={c.fg2} />}
        <Text numberOfLines={1} style={[styles.canonLabel, { color: disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: theme.font.menu }]}>
          {text(label)}
        </Text>
        {value ? (sym ? <Icon name={sym} size={18} color={c.fg} /> : <Text numberOfLines={1} style={[styles.canonValue, { color: c.fg, fontFamily: theme.font.menu }]}>{value}</Text>) : null}
        {arrow && <Text style={[styles.canonArrow, { color: c.fg2 }]}>›</Text>}
      </View>
    );
  } else if (id === "nikon") {
    row = (
      <View style={styles.nikonRow}>
        <View style={[styles.nikonLabelCell, { backgroundColor: on ? c.accent : "#262626" }]}>
          {icon && <Icon name={icon} size={18} color={on ? c.onAccent : c.fg2} />}
          <Text numberOfLines={1} style={[styles.nikonLabel, { color: on ? c.onAccent : disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: theme.font.menu }]}>
            {label}
          </Text>
        </View>
        <View style={[styles.nikonValueCell, { backgroundColor: on ? "#F2B200" : "#1C1C1C" }]}>
          {sym ? (
            <Icon name={sym} size={18} color={on ? c.onAccent : c.fg} />
          ) : (
            <Text numberOfLines={1} style={[styles.nikonValue, { color: on ? c.onAccent : c.fg, fontFamily: theme.font.menuBold }]}>
              {value ? text(value) : arrow ? "›" : "--"}
            </Text>
          )}
        </View>
      </View>
    );
  } else if (id === "sony") {
    row = (
      <View style={[styles.sonyRow, on && { backgroundColor: c.accent }]}>
        {index !== undefined ? (
          <View style={[styles.sonyNum, { borderColor: on ? "#fff" : c.fg2, backgroundColor: on ? "#fff" : "transparent" }]}>
            <Text style={[styles.sonyNumText, { color: on ? c.accent : c.fg2, fontFamily: theme.font.menuBold }]}>{index}</Text>
          </View>
        ) : icon ? (
          <Icon name={icon} size={16} color={on ? "#fff" : c.fg2} />
        ) : null}
        <Text numberOfLines={1} style={[styles.sonyLabel, { color: on ? "#fff" : disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: theme.font.menu }]}>
          {label}
        </Text>
        {value ? (sym ? <Icon name={sym} size={18} color={on ? "#fff" : c.accent} /> : <Text numberOfLines={1} style={[styles.sonyValue, { color: on ? "#fff" : c.accent, fontFamily: theme.font.menu }]}>{value}</Text>) : null}
        {arrow && <Text style={{ color: on ? "#fff" : c.fg2 }}>▸</Text>}
      </View>
    );
  } else if (id === "fujifilm") {
    row = (
      <View style={[styles.fujiRow, { borderBottomColor: c.line, borderRadius: theme.radius }, on && { backgroundColor: "#E4E4E4" }]}>
        {icon && <Icon name={icon} size={18} color={on ? "#111" : c.fg2} />}
        <Text numberOfLines={1} style={[styles.fujiLabel, { color: on ? "#111" : disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: on ? theme.font.menuBold : theme.font.menu }]}>
          {label.toLocaleUpperCase()}
        </Text>
        {value ? (sym ? <Icon name={sym} size={18} color={on ? "#111" : c.fg2} /> : <Text numberOfLines={1} style={[styles.fujiValue, { color: on ? "#111" : c.fg2, fontFamily: theme.font.menu }]}>{value}</Text>) : null}
        {arrow && <Icon name="chevron" size={14} color={on ? "#111" : c.fg3} />}
      </View>
    );
  } else if (id === "panasonic") {
    row = (
      <View style={[styles.lumixRow, { borderBottomColor: c.line, borderRadius: theme.radius }, on && { backgroundColor: c.accent }]}>
        {icon && <Icon name={icon} size={18} color={on ? "#fff" : c.fg2} />}
        <Text numberOfLines={1} style={[styles.lumixLabel, { color: on ? "#fff" : disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: theme.font.menu }]}>
          {text(label)}
        </Text>
        {value ? (sym ? <Icon name={sym} size={18} color={on ? "#fff" : c.fg2} /> : <Text numberOfLines={1} style={[styles.lumixValue, { color: on ? "#fff" : c.fg2, fontFamily: theme.font.menuBold }]}>{text(value)}</Text>) : null}
        {arrow && <Icon name="chevron" size={14} color={on ? "#fff" : c.fg3} />}
      </View>
    );
  } else {
    row = (
      <View style={[styles.shootyRow, { borderBottomColor: c.line }, on && { borderColor: c.accent, borderBottomColor: c.accent, borderWidth: 2 }]}>
        {icon && <Icon name={icon} size={18} color={c.fg2} />}
        <View style={styles.flex}>
          <Text style={[styles.shootyLabel, { color: disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: on ? theme.font.menuBold : theme.font.menu }]}>{label}</Text>
          {detail ? <Text style={[styles.shootyDetail, { color: c.fg2, fontFamily: theme.font.menu }]}>{detail}</Text> : null}
        </View>
        {value ? sym ? <Icon name={sym} size={18} color={c.fg2} /> : <Text style={[styles.shootyValue, { color: c.fg2, fontFamily: theme.font.menuBold }]}>{value}</Text> : null}
        {arrow && <Icon name="chevron" size={16} color={c.fg3} />}
      </View>
    );
  }

  const body = !onPress && !onLongPress ? (
    row
  ) : (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      accessibilityState={{ selected: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress ? (e) => onLongPress(e.nativeEvent.pageY) : undefined}
      delayLongPress={350}
    >
      {({ pressed }) => <View style={pressed && { opacity: 0.7 }}>{row}</View>}
    </Pressable>
  );
  if (!trailing) return body;
  // A button of its own at the end of the row, so "Send" isn't mistaken for text.
  return (
    <View style={styles.trailRow}>
      <View style={styles.flex}>{body}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${trailing.label}: ${label}`} onPress={trailing.onPress} style={({ pressed }) => [styles.trail, { borderColor: theme.color.accent, borderRadius: theme.radius }, pressed && { backgroundColor: theme.color.accent }]}>
        {({ pressed }) => (
          <>
            <Icon name={trailing.icon} size={16} color={pressed ? theme.color.onAccent : theme.color.accent} />
            <Text style={{ color: pressed ? theme.color.onAccent : theme.color.accent, fontFamily: theme.font.menuBold, fontSize: 14 }}>{trailing.label}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

/** A group's title inside a page, in the look's label type. */
function SectionTitle({ title }: { title: string }) {
  const theme = useBrand();
  return <Text style={[styles.section, { color: theme.color.fg2, fontFamily: theme.font.label, borderBottomColor: theme.color.line }]}>{cased(theme, title).toUpperCase()}</Text>;
}

/** A line of explanation: the camera's help line, or Shooty's note. */
export function MenuNote({ children }: { children: string }) {
  const theme = useBrand();
  return <Text style={[styles.note, { color: theme.color.fg2, fontFamily: theme.font.menu }]}>{children}</Text>;
}

/**
 * The page's main action, the way the camera asks you to confirm: Canon's SET key, Nikon's OK
 * bar, Sony's framed OK box, Fujifilm's SET, Lumix's blue button, Shooty's red bar.
 */
export function MenuButton({ children, onPress, icon, disabled }: { children: string; onPress(): void; icon?: IconName; disabled?: boolean }) {
  const theme = useBrand();
  const c = theme.color;
  const id = theme.id;
  const label = theme.upper || id === "shooty" || id === "fujifilm" ? children.toLocaleUpperCase() : children;
  const key = id === "canon" ? "SET" : id === "nikon" ? "OK" : id === "sony" ? "●" : id === "fujifilm" ? "SET" : id === "panasonic" ? "MENU/SET" : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={children} disabled={disabled} onPress={onPress} style={({ pressed }) => (pressed || disabled) && { opacity: disabled ? 0.35 : 0.75 }}>
      {id === "shooty" ? (
        <View style={[styles.shootyButton, { backgroundColor: c.accent }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.buttonText, { color: c.onAccent, fontFamily: theme.font.display }]}>{label}</Text>
          {icon ? <Icon name={icon} size={20} color={c.onAccent} /> : <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.buttonText, { color: c.onAccent }]}>→</Text>}
        </View>
      ) : id === "sony" ? (
        <View style={styles.sonyOkWrap}>
          <View style={[styles.sonyOk, { borderColor: "#fff" }]}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.buttonText, { color: "#fff", fontFamily: theme.font.menuBold }]}>{label}</Text>
          </View>
        </View>
      ) : id === "nikon" ? (
        <View style={[styles.nikonRow, { marginHorizontal: 8, marginVertical: 10 }]}>
          <View style={[styles.nikonLabelCell, { backgroundColor: c.accent }]}>
            {icon && <Icon name={icon} size={18} color={c.onAccent} />}
            <Text style={[styles.nikonLabel, { color: c.onAccent, fontFamily: theme.font.menuBold }]}>{label}</Text>
          </View>
          <View style={[styles.nikonValueCell, { backgroundColor: "#F2B200" }]}>
            <Text style={[styles.nikonValue, { color: c.onAccent, fontFamily: theme.font.menuBold }]}>{key}</Text>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.keyButton,
            { borderColor: id === "canon" ? "#fff" : c.accent, backgroundColor: id === "panasonic" ? c.accent : id === "fujifilm" ? "#E4E4E4" : "transparent", borderRadius: theme.radius },
          ]}
        >
          <View style={[styles.keyCap, { borderColor: id === "fujifilm" ? "#111" : "#fff" }]}>
            <Text style={[styles.keyCapText, { color: id === "fujifilm" ? "#111" : "#fff", fontFamily: theme.font.menuBold }]}>{key}</Text>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.buttonText, { color: id === "fujifilm" ? "#111" : "#fff", fontFamily: theme.font.menuBold }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Small boxed key hints along the bottom ("MENU ↩", "INFO Help"), as cameras print them. */
function KeyHints({ hints, theme }: { hints: Array<[string, string]>; theme: BrandTheme }) {
  return (
    <View style={styles.hints}>
      {hints.map(([key, what]) => (
        <View key={key} style={styles.hint}>
          <View style={[styles.keyCap, { borderColor: theme.color.fg2 }]}>
            <Text style={[styles.keyCapText, { color: theme.color.fg2, fontFamily: theme.font.menuBold }]}>{key}</Text>
          </View>
          <Text style={[styles.hintText, { color: theme.color.fg2, fontFamily: theme.font.menu }]}>{what}</Text>
        </View>
      ))}
    </View>
  );
}

/** A page's rows and free content, numbered where the camera numbers them. */
function Items({ items, at, setCursor, numbered }: { items: Item[]; at?: Item; setCursor(key: string): void; numbered?: boolean }) {
  let n = 0;
  return (
    <>
      {items.map((item) => {
        if (item.kind === "node") return <View key={item.key}>{item.node}</View>;
        if (item.kind === "section") return <SectionTitle key={item.key} title={item.title} />;
        n++;
        return (
          <MenuRow
            key={item.key}
            label={item.label}
            value={item.value}
            selected={at?.key === item.key}
            disabled={item.disabled}
            index={numbered ? n : undefined}
            choice={item.choice}
            picked={item.selected}
            onLongPress={item.onLongPress}
            trailing={item.trailing}
            onPress={
              item.onPress
                ? () => {
                    setCursor(item.key);
                    item.onPress?.();
                  }
                : undefined
            }
          />
        );
      })}
    </>
  );
}

const helpOf = (at?: Item) => (at && at.kind === "row" ? at.help : undefined);

const styles = StyleSheet.create({
  section: { fontSize: 13, letterSpacing: 1.2, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8 },
  trailRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  trail: { flexDirection: "row", alignItems: "center", gap: 6, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  list: { paddingHorizontal: 8, paddingTop: 4, paddingBottom: 8 },
  help: { fontSize: 14, lineHeight: 19, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  nums: { flexDirection: "row", gap: 6 },
  num: { width: 26, height: 26, alignItems: "center", justifyContent: "center" },
  numBoxed: { borderWidth: 1, borderColor: "transparent" },
  numText: { fontSize: 16 },
  canonHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 10 },
  canonTitle: { fontSize: 20 },
  line3: { height: 3, marginHorizontal: 8 },
  shootyTitle: { fontSize: 13, letterSpacing: 1.5 },
  shootyHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8 },
  nikonHeadRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16, borderBottomWidth: 1, paddingHorizontal: 12 },
  shootyList: { paddingHorizontal: 16, paddingBottom: 8 },
  tabBar: { flexDirection: "row", marginHorizontal: 8, paddingTop: 6, paddingBottom: 4, gap: 4 },
  tab: { flex: 1, height: 54, alignItems: "center", justifyContent: "center", gap: 3 },
  tabLabel: { fontSize: 9, letterSpacing: 0.5 },
  flex: { flex: 1 },
  row: { flexDirection: "row" },
  note: { fontSize: 14, lineHeight: 20, paddingVertical: 8, paddingHorizontal: 4 },
  buttonText: { fontSize: 17, flexShrink: 1 },

  // Canon
  canonTabs: { flexDirection: "row", paddingHorizontal: 8, paddingTop: 6, gap: 2 },
  canonTab: { flex: 1, height: 42, alignItems: "center", justifyContent: "center" },
  canonLine: { height: 3, marginHorizontal: 8 },
  canonNums: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
  canonNum: { width: 26, height: 26, alignItems: "center", justifyContent: "center" },
  canonNumText: { fontSize: 17 },
  canonPageName: { marginLeft: "auto", fontSize: 14 },
  canonList: { paddingHorizontal: 8, paddingTop: 4 },
  canonRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 14, borderWidth: 3, borderColor: "transparent", borderBottomColor: "#202020" },
  canonLabel: { flex: 1.3, fontSize: 20 },
  canonValue: { flex: 1, fontSize: 19 },
  canonArrow: { fontSize: 24, marginLeft: 4 },
  canonHelp: { fontSize: 14, lineHeight: 19, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },

  // Nikon
  nikonRail: { width: 62, paddingTop: 8, backgroundColor: "#000" },
  nikonTab: { height: 56, alignItems: "center", justifyContent: "center" },
  nikonDivider: { width: 2, backgroundColor: "#5A5A5A" },
  nikonTitle: { fontSize: 22, textAlign: "center", paddingVertical: 8, letterSpacing: 0.5 },
  nikonList: { paddingLeft: 6, paddingRight: 4, gap: 3 },
  nikonRow: { flexDirection: "row", height: 50, gap: 3 },
  nikonLabelCell: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 },
  nikonLabel: { fontSize: 21, flex: 1 },
  nikonValueCell: { width: 76, alignItems: "center", justifyContent: "center" },
  nikonValue: { fontSize: 20 },
  nikonScroll: { width: 5, backgroundColor: "#1A1A1A", marginRight: 4 },
  nikonThumb: { height: "35%", backgroundColor: "#D8D8D8" },
  nikonHelp: { fontSize: 14, paddingHorizontal: 10, paddingVertical: 8 },

  // Sony
  sonyTabs: { flexDirection: "row", gap: 4, paddingHorizontal: 10, paddingTop: 6 },
  sonyTab: { width: 46, height: 36, alignItems: "center", justifyContent: "center" },
  sonyHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
  sonyTitle: { fontSize: 19 },
  sonyCount: { fontSize: 15 },
  sonyList: { paddingHorizontal: 10, paddingTop: 6, gap: 2 },
  sonyRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 44, paddingHorizontal: 10 },
  sonyNum: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  sonyNumText: { fontSize: 12 },
  sonyLabel: { flex: 1, fontSize: 18 },
  sonyValue: { fontSize: 16 },
  sonyHelp: { fontSize: 14, paddingHorizontal: 14, paddingVertical: 6 },
  sonyFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1 },
  sonyDot: { width: 9, height: 9, marginRight: 4 },
  sonyOkWrap: { alignItems: "center", paddingVertical: 14 },
  sonyOk: { borderWidth: 2, minWidth: 200, height: 46, alignItems: "center", justifyContent: "center", backgroundColor: "#111" },

  // Fujifilm
  fujiHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, height: 44 },
  fujiTitle: { fontSize: 18, letterSpacing: 1 },
  fujiCount: { fontSize: 15 },
  fujiRail: { width: 70 },
  fujiTab: { height: 62, alignItems: "center", justifyContent: "center", gap: 3 },
  fujiTag: { fontSize: 10, letterSpacing: 0.5 },
  fujiList: { paddingHorizontal: 8, paddingTop: 4 },
  fujiRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 46, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  fujiLabel: { flex: 1, fontSize: 16, letterSpacing: 0.5 },
  fujiValue: { fontSize: 15 },
  fujiHelp: { fontSize: 14, paddingHorizontal: 14, paddingVertical: 6 },
  fujiFoot: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1 },

  // Panasonic
  lumixTabs: { width: 54, paddingTop: 6 },
  lumixTab: { height: 54, alignItems: "center", justifyContent: "center" },
  lumixPages: { width: 34, paddingTop: 6, alignItems: "center", gap: 6, borderRightWidth: 1 },
  lumixPage: { width: 26, height: 30, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  lumixPageText: { fontSize: 16 },
  lumixHead: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  lumixTitle: { fontSize: 19, letterSpacing: 0.5 },
  lumixList: { paddingHorizontal: 6, paddingTop: 4 },
  lumixRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  lumixLabel: { flex: 1, fontSize: 18 },
  lumixValue: { fontSize: 16 },
  lumixHelp: { fontSize: 14, paddingHorizontal: 14, paddingVertical: 8 },

  // Shooty
  shootyBody: { padding: 24, gap: 32 },
  shootySection: { gap: 4 },
  shootySectionLabel: { fontSize: 13, letterSpacing: 1.5, marginBottom: 4 },
  shootyRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  shootyLabel: { fontSize: 17 },
  shootyDetail: { fontSize: 13, marginTop: 2 },
  shootyValue: { fontSize: 15 },
  shootyButton: { minHeight: 56, marginVertical: 12, marginHorizontal: 16, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

  // Key hints and key-style buttons
  hints: { flexDirection: "row", gap: 10, alignItems: "center" },
  hint: { flexDirection: "row", alignItems: "center", gap: 4 },
  hintText: { fontSize: 14 },
  keyCap: { borderWidth: 1, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1 },
  keyCapText: { fontSize: 12, letterSpacing: 0.5 },
  keyButton: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, marginHorizontal: 12, marginVertical: 12, paddingHorizontal: 16, borderWidth: 2 },
});
