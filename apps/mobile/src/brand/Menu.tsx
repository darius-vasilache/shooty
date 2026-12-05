import { useMemo, useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
  const [tab, setTab] = useState(Math.max(0, pages.findIndex((p) => p.key === initial)));
  const [sub, setSub] = useState(0);
  const page = pages[tab] ?? pages[0]!;
  const go = (i: number) => {
    setTab(i);
    setSub(0);
  };
  const props = { theme, pages, page, tab, sub, go, setSub };
  switch (theme.id) {
    case "canon":
      return <CanonMenu {...props} />;
    case "nikon":
      return <NikonMenu {...props} />;
    case "sony":
      return <SonyMenu {...props} />;
    case "fujifilm":
      return <FujiMenu {...props} />;
    case "panasonic":
      return <LumixMenu {...props} />;
    default:
      return <ShootyMenu theme={theme} pages={pages} />;
  }
}

interface LayoutProps {
  theme: BrandTheme;
  pages: MenuPage[];
  page: MenuPage;
  tab: number;
  sub: number;
  go(i: number): void;
  setSub(i: number): void;
}

/** Rows a page holds on each camera. */
const PER_PAGE: Record<string, number> = { canon: 6, sony: 6, fujifilm: 7, panasonic: 6 };

function usePaged(theme: BrandTheme, page: MenuPage, sub: number) {
  const subs = useMemo(() => paginate(page.items, PER_PAGE[theme.id] ?? 99), [page, theme.id]);
  const items = subs[Math.min(sub, subs.length - 1)] ?? [];
  // The cursor: the chosen row if there is one, else the first; moved by a tap.
  const [cursor, setCursor] = useState<string | null>(null);
  const rows = items.filter((i): i is Extract<Item, { kind: "row" }> => i.kind === "row");
  const at = rows.find((r) => r.key === cursor) ?? rows.find((r) => r.selected) ?? rows[0];
  return { subs, items, at, setCursor };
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
  const quiet = !onPress && !on;
  let row: ReactNode;

  if (id === "canon") {
    row = (
      <View style={[styles.canonRow, on && { borderColor: c.accent, backgroundColor: "#1A1A1A" }]}>
        {icon && <Icon name={icon} size={18} color={c.fg2} />}
        <Text numberOfLines={1} style={[styles.canonLabel, { color: disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: theme.font.menu }]}>
          {text(label)}
        </Text>
        {value ? <Text numberOfLines={1} style={[styles.canonValue, { color: c.fg, fontFamily: theme.font.menu }]}>{value}</Text> : null}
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
          <Text numberOfLines={1} style={[styles.nikonValue, { color: on ? c.onAccent : c.fg, fontFamily: theme.font.menuBold }]}>
            {value ? text(value) : arrow ? "›" : "--"}
          </Text>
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
        {value ? <Text numberOfLines={1} style={[styles.sonyValue, { color: on ? "#fff" : c.accent, fontFamily: theme.font.menu }]}>{value}</Text> : null}
        {arrow && <Text style={{ color: on ? "#fff" : c.fg2 }}>▸</Text>}
      </View>
    );
  } else if (id === "fujifilm") {
    row = (
      <View style={[styles.fujiRow, { borderBottomColor: c.line }, on && { backgroundColor: "#E4E4E4" }]}>
        {icon && <Icon name={icon} size={18} color={on ? "#111" : c.fg2} />}
        <Text numberOfLines={1} style={[styles.fujiLabel, { color: on ? "#111" : disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: on ? theme.font.menuBold : theme.font.menu }]}>
          {label.toLocaleUpperCase()}
        </Text>
        {value ? <Text numberOfLines={1} style={[styles.fujiValue, { color: on ? "#111" : c.fg2, fontFamily: theme.font.menu }]}>{value}</Text> : null}
        {arrow && <Icon name="chevron" size={14} color={on ? "#111" : c.fg3} />}
      </View>
    );
  } else if (id === "panasonic") {
    row = (
      <View style={[styles.lumixRow, { borderBottomColor: c.line }, on && { backgroundColor: c.accent }]}>
        {icon && <Icon name={icon} size={18} color={on ? "#fff" : c.fg2} />}
        <Text numberOfLines={1} style={[styles.lumixLabel, { color: on ? "#fff" : disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: theme.font.menu }]}>
          {text(label)}
        </Text>
        {value ? <Text numberOfLines={1} style={[styles.lumixValue, { color: on ? "#fff" : c.fg2, fontFamily: theme.font.menuBold }]}>{text(value)}</Text> : null}
        {arrow && <Icon name="chevron" size={14} color={on ? "#fff" : c.fg3} />}
      </View>
    );
  } else {
    row = (
      <View style={[styles.shootyRow, { borderBottomColor: c.line }, on && { borderColor: c.accent, borderWidth: 2, borderRadius: 10 }]}>
        {icon && <Icon name={icon} size={18} color={c.fg2} />}
        <View style={styles.flex}>
          <Text style={[styles.shootyLabel, { color: disabled ? c.fg3 : quiet ? c.fg2 : c.fg, fontFamily: on ? theme.font.menuBold : theme.font.menu }]}>{label}</Text>
          {detail ? <Text style={[styles.shootyDetail, { color: c.fg2, fontFamily: theme.font.menu }]}>{detail}</Text> : null}
        </View>
        {value ? <Text style={[styles.shootyValue, { color: c.fg2, fontFamily: theme.font.menuBold }]}>{value}</Text> : null}
        {arrow && <Icon name="chevron" size={16} color={c.fg3} />}
      </View>
    );
  }

  if (!onPress) return row;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} accessibilityState={{ selected: on, disabled: !!disabled }} disabled={disabled} onPress={onPress}>
      {({ pressed }) => <View style={pressed && { opacity: 0.7 }}>{row}</View>}
    </Pressable>
  );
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
          <Text style={[styles.buttonText, { color: c.onAccent, fontFamily: theme.font.display }]}>{label}</Text>
          {icon ? <Icon name={icon} size={20} color={c.onAccent} /> : <Text style={[styles.buttonText, { color: c.onAccent }]}>→</Text>}
        </View>
      ) : id === "sony" ? (
        <View style={styles.sonyOkWrap}>
          <View style={[styles.sonyOk, { borderColor: "#fff" }]}>
            <Text style={[styles.buttonText, { color: "#fff", fontFamily: theme.font.menuBold }]}>{label}</Text>
          </View>
        </View>
      ) : id === "nikon" ? (
        <View style={styles.nikonRow}>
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
          <Text style={[styles.buttonText, { color: id === "fujifilm" ? "#111" : "#fff", fontFamily: theme.font.menuBold }]}>{label}</Text>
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

/* ----------------------------------------------------------------- Canon */

function CanonMenu({ theme, pages, page, tab, sub, go, setSub }: LayoutProps) {
  const c = theme.color;
  const { subs, items, at, setCursor } = usePaged(theme, page, sub);
  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <View style={styles.canonTabs}>
        {pages.map((p, i) => (
          <Pressable key={p.key} accessibilityRole="tab" accessibilityLabel={p.title} accessibilityState={{ selected: i === tab }} onPress={() => go(i)} style={[styles.canonTab, i === tab && { backgroundColor: c.accent }]}>
            <Icon name={p.icon} size={22} color="#fff" />
          </Pressable>
        ))}
      </View>
      <View style={[styles.canonLine, { backgroundColor: c.accent }]} />
      <View style={styles.canonNums}>
        {subs.map((_, i) => (
          <Pressable key={i} onPress={() => setSub(i)} style={[styles.canonNum, i === Math.min(sub, subs.length - 1) && { backgroundColor: "#8C0F12" }]}>
            <Text style={[styles.canonNumText, { color: "#fff", fontFamily: theme.font.menuBold }]}>{i + 1}</Text>
          </Pressable>
        ))}
        <Text style={[styles.canonPageName, { color: c.fg2, fontFamily: theme.font.menu }]}>{page.title}</Text>
      </View>
      <ScrollView style={styles.flex} contentContainerStyle={styles.canonList}>
        <Items items={items} at={at} setCursor={setCursor} />
      </ScrollView>
      {helpOf(at) ? <Text style={[styles.canonHelp, { color: c.fg2, borderTopColor: c.line, fontFamily: theme.font.menu }]}>{helpOf(at)}</Text> : null}
      {page.action && <MenuButton onPress={page.action.onPress}>{page.action.label}</MenuButton>}
    </View>
  );
}

/* ----------------------------------------------------------------- Nikon */

function NikonMenu({ theme, pages, page, tab, go }: LayoutProps) {
  const c = theme.color;
  const { items, at, setCursor } = usePaged(theme, page, 0);
  return (
    <View style={[styles.flex, styles.row, { backgroundColor: c.bg }]}>
      <View style={styles.nikonRail}>
        {pages.map((p, i) => (
          <Pressable key={p.key} accessibilityRole="tab" accessibilityLabel={p.title} accessibilityState={{ selected: i === tab }} onPress={() => go(i)} style={[styles.nikonTab, i === tab && { backgroundColor: "#C9B98F" }]}>
            <Icon name={p.icon} size={24} color={i === tab ? "#1A1A1A" : "#D8D8D8"} />
          </Pressable>
        ))}
      </View>
      <View style={styles.nikonDivider} />
      <View style={styles.flex}>
        <Text style={[styles.nikonTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{page.title.toLocaleUpperCase()}</Text>
        <View style={[styles.flex, styles.row]}>
          <ScrollView style={styles.flex} contentContainerStyle={styles.nikonList}>
            <Items items={items} at={at} setCursor={setCursor} />
            {page.action && <MenuButton onPress={page.action.onPress}>{page.action.label}</MenuButton>}
          </ScrollView>
          <View style={styles.nikonScroll}>
            <View style={styles.nikonThumb} />
          </View>
        </View>
        {helpOf(at) ? <Text style={[styles.nikonHelp, { color: c.fg2, fontFamily: theme.font.menu }]}>? {helpOf(at)}</Text> : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ Sony */

function SonyMenu({ theme, pages, page, tab, sub, go, setSub }: LayoutProps) {
  const c = theme.color;
  const { subs, items, at, setCursor } = usePaged(theme, page, sub);
  const shown = Math.min(sub, subs.length - 1);
  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <View style={styles.sonyTabs}>
        {pages.map((p, i) => (
          <Pressable key={p.key} accessibilityRole="tab" accessibilityLabel={p.title} accessibilityState={{ selected: i === tab }} onPress={() => go(i)} style={[styles.sonyTab, i === tab && { backgroundColor: "#7A3E8E" }]}>
            <Icon name={p.icon} size={20} color="#fff" />
          </Pressable>
        ))}
      </View>
      <View style={[styles.sonyHead, { borderBottomColor: c.line }]}>
        <Text style={[styles.sonyTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{page.title}</Text>
        <Text style={[styles.sonyCount, { color: c.fg2, fontFamily: theme.font.menu }]}>
          ‹ {shown + 1}/{subs.length} ›
        </Text>
      </View>
      <ScrollView style={styles.flex} contentContainerStyle={styles.sonyList}>
        <Items items={items} at={at} setCursor={setCursor} numbered />
        {page.action && <MenuButton onPress={page.action.onPress}>{page.action.label}</MenuButton>}
      </ScrollView>
      {helpOf(at) ? <Text style={[styles.sonyHelp, { color: c.fg2, fontFamily: theme.font.menu }]}>{helpOf(at)}</Text> : null}
      <View style={[styles.sonyFoot, { borderTopColor: c.line }]}>
        <View style={styles.row}>
          {subs.map((_, i) => (
            <Pressable key={i} onPress={() => setSub(i)} hitSlop={6}>
              <View style={[styles.sonyDot, { backgroundColor: i === shown ? c.accent : "#8A8A8A" }]} />
            </Pressable>
          ))}
        </View>
        <KeyHints theme={theme} hints={[["?", ""], ["MENU", "↩"]]} />
      </View>
    </View>
  );
}

/* -------------------------------------------------------------- Fujifilm */

const FUJI_TAGS: Record<string, string> = { shoot: "SHOOT", places: "PLACE", cameras: "CAM", sync: "SYNC", reports: "FILE", you: "SET UP" };

function FujiMenu({ theme, pages, page, tab, sub, go, setSub }: LayoutProps) {
  const c = theme.color;
  const { subs, items, at, setCursor } = usePaged(theme, page, sub);
  const shown = Math.min(sub, subs.length - 1);
  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <View style={[styles.fujiHead, { backgroundColor: "#2E2E2E" }]}>
        <Text style={[styles.fujiTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{page.title.toLocaleUpperCase()}</Text>
        <Pressable onPress={() => setSub((shown + 1) % subs.length)} hitSlop={8}>
          <Text style={[styles.fujiCount, { color: c.fg2, fontFamily: theme.font.menu }]}>
            {shown + 1}/{subs.length}
          </Text>
        </Pressable>
      </View>
      <View style={[styles.flex, styles.row]}>
        <View style={[styles.fujiRail, { backgroundColor: "#141414" }]}>
          {pages.map((p, i) => (
            <Pressable key={p.key} accessibilityRole="tab" accessibilityLabel={p.title} accessibilityState={{ selected: i === tab }} onPress={() => go(i)} style={[styles.fujiTab, i === tab && { backgroundColor: "#E4E4E4" }]}>
              <Icon name={p.icon} size={20} color={i === tab ? "#111" : c.fg2} />
              <Text style={[styles.fujiTag, { color: i === tab ? "#111" : c.fg3, fontFamily: theme.font.menuBold }]}>{FUJI_TAGS[p.key]}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.fujiList}>
          <Items items={items} at={at} setCursor={setCursor} />
          {page.action && <MenuButton onPress={page.action.onPress}>{page.action.label}</MenuButton>}
        </ScrollView>
      </View>
      {helpOf(at) ? <Text style={[styles.fujiHelp, { color: c.fg2, fontFamily: theme.font.menu }]}>{helpOf(at)}</Text> : null}
      <View style={[styles.fujiFoot, { borderTopColor: c.line }]}>
        <KeyHints theme={theme} hints={[["◀", "BACK"]]} />
        <KeyHints theme={theme} hints={[["OK", "SET"]]} />
      </View>
    </View>
  );
}

/* ------------------------------------------------------------- Panasonic */

function LumixMenu({ theme, pages, page, tab, sub, go, setSub }: LayoutProps) {
  const c = theme.color;
  const { subs, items, at, setCursor } = usePaged(theme, page, sub);
  const shown = Math.min(sub, subs.length - 1);
  return (
    <View style={[styles.flex, styles.row, { backgroundColor: c.bg }]}>
      <View style={[styles.lumixTabs, { backgroundColor: c.panel }]}>
        {pages.map((p, i) => (
          <Pressable key={p.key} accessibilityRole="tab" accessibilityLabel={p.title} accessibilityState={{ selected: i === tab }} onPress={() => go(i)} style={[styles.lumixTab, i === tab && { backgroundColor: c.accent }]}>
            <Icon name={p.icon} size={22} color="#fff" />
          </Pressable>
        ))}
      </View>
      <View style={[styles.lumixPages, { backgroundColor: "#0B1220", borderRightColor: c.line }]}>
        {subs.map((_, i) => (
          <Pressable key={i} onPress={() => setSub(i)} style={[styles.lumixPage, i === shown && { borderColor: c.accent }]}>
            <Text style={[styles.lumixPageText, { color: i === shown ? "#fff" : c.fg3, fontFamily: theme.font.menuBold }]}>{i + 1}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.flex}>
        <View style={[styles.lumixHead, { borderBottomColor: c.line }]}>
          <Text style={[styles.lumixTitle, { color: c.fg, fontFamily: theme.font.menuBold }]}>{page.title.toLocaleUpperCase()}</Text>
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.lumixList}>
          <Items items={items} at={at} setCursor={setCursor} />
          {page.action && <MenuButton onPress={page.action.onPress}>{page.action.label}</MenuButton>}
        </ScrollView>
        {helpOf(at) ? <Text style={[styles.lumixHelp, { color: c.fg2, fontFamily: theme.font.menu }]}>{helpOf(at)}</Text> : null}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- Shooty */

function ShootyMenu({ theme, pages }: { theme: BrandTheme; pages: MenuPage[] }) {
  const c = theme.color;
  return (
    <ScrollView style={[styles.flex, { backgroundColor: c.bg }]} contentContainerStyle={styles.shootyBody}>
      {pages.map((p) => (
        <View key={p.key} style={styles.shootySection}>
          <Text style={[styles.shootySectionLabel, { color: c.fg2, fontFamily: theme.font.label }]}>{p.title.toUpperCase()}</Text>
          {p.items.map((item) =>
            item.kind === "node" ? (
              <View key={item.key}>{item.node}</View>
            ) : (
              <MenuRow key={item.key} label={item.label} value={item.value} detail={item.help} selected={item.selected} choice={item.choice} picked={item.selected} disabled={item.disabled} onPress={item.onPress} />
            ),
          )}
          {p.action && <MenuButton onPress={p.action.onPress}>{p.action.label}</MenuButton>}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: "row" },
  note: { fontSize: 14, lineHeight: 20, paddingVertical: 8, paddingHorizontal: 4 },
  buttonText: { fontSize: 17 },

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
  fujiRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 46, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 3 },
  fujiLabel: { flex: 1, fontSize: 16, letterSpacing: 0.5 },
  fujiValue: { fontSize: 15 },
  fujiHelp: { fontSize: 14, paddingHorizontal: 14, paddingVertical: 6 },
  fujiFoot: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1 },

  // Panasonic
  lumixTabs: { width: 54, paddingTop: 6 },
  lumixTab: { height: 54, alignItems: "center", justifyContent: "center", borderRadius: 2 },
  lumixPages: { width: 34, paddingTop: 6, alignItems: "center", gap: 6, borderRightWidth: 1 },
  lumixPage: { width: 26, height: 30, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  lumixPageText: { fontSize: 16 },
  lumixHead: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  lumixTitle: { fontSize: 19, letterSpacing: 0.5 },
  lumixList: { paddingHorizontal: 6, paddingTop: 4 },
  lumixRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 48, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: 2 },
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
  shootyButton: { minHeight: 56, marginVertical: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },

  // Key hints and key-style buttons
  hints: { flexDirection: "row", gap: 10, alignItems: "center" },
  hint: { flexDirection: "row", alignItems: "center", gap: 4 },
  hintText: { fontSize: 14 },
  keyCap: { borderWidth: 1, borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1 },
  keyCapText: { fontSize: 12, letterSpacing: 0.5 },
  keyButton: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, marginHorizontal: 12, marginVertical: 12, paddingHorizontal: 16, borderWidth: 2 },
});
