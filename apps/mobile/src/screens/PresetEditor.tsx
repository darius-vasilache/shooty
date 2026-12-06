import { renderPathTemplate, serializePreset, type EventPreset } from "@shooty/core";

/** Blends two #RRGGBB colours. */
function mix(a: string, b: string, t: number): string {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, "0")).join("")}`;
}
import { useState } from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { Glass } from "../brand/Glass";
import { Icon } from "../brand/Icon";
import { MenuButton, MenuNote, MenuRow } from "../brand/Menu";
import { cased, useBrand } from "../brand/Theme";
import { useI18n } from "../i18n";
import { DEFAULTS, explain, TEMPLATES } from "../presets";

/**
 * One event type, explained and editable: its name and what it's for, the usual places (they're
 * ready in every session started from it), how big a place is, when a stop counts, what happens
 * between places, the folders, GPS. Shooty's own types can be changed too (and put back).
 */
export function PresetEditor({
  preset,
  isNew,
  changed,
  onSave,
  onStart,
  onDelete,
  onReset,
  onClose,
}: {
  preset: EventPreset;
  isNew: boolean;
  /** A built-in type this phone changed: can be put back. */
  changed: boolean;
  onSave(p: EventPreset): void;
  onStart(p: EventPreset): void;
  onDelete(): void;
  onReset(): void;
  onClose(): void;
}) {
  const { t } = useI18n();
  const theme = useBrand();
  const c = theme.color;
  const [p, setP] = useState(preset);
  const [newPlace, setNewPlace] = useState("");
  const radius = p.settings.radiusMeters ?? DEFAULTS.radiusMeters;
  const dwell = Math.round((p.settings.minDwellMs ?? DEFAULTS.minDwellMs) / 60_000);
  const template = p.output.template ?? DEFAULTS.template;
  const gps = p.output.writeGps ?? DEFAULTS.writeGps;
  const input = [styles.input, { color: c.fg, borderBottomColor: c.accent, fontFamily: theme.font.menu }];
  const label = (text: string) => <Text style={[styles.label, { color: c.fg2, fontFamily: theme.font.label }]}>{cased(theme, text).toUpperCase()}</Text>;

  // From white (small) to the accent (large): how far a value is along its range, at a glance.
  const scale = (x: number) => mix("#FFFFFF", c.accent, Math.max(0, Math.min(1, x)));
  // A setting changed with − and +, the way a camera dial steps through values.
  const stepper = (name: string, value: string, minus: () => void, plus: () => void, tint = c.accent) => (
    <View style={[styles.stepper, { borderBottomColor: c.line }]}>
      <Text style={[styles.stepName, { color: c.fg, fontFamily: theme.font.menu }]}>{cased(theme, name)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} −`} onPress={minus} style={[styles.stepBtn, { borderColor: c.line }]}>
        <Text style={[styles.stepSign, { color: c.fg }]}>−</Text>
      </Pressable>
      <Text style={[styles.stepValue, { color: tint, fontFamily: theme.font.numbers }]}>{value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${name} +`} onPress={plus} style={[styles.stepBtn, { borderColor: c.line }]}>
        <Text style={[styles.stepSign, { color: c.fg }]}>+</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.flex, { backgroundColor: c.bg }]}>
      <View style={[styles.head, { borderBottomColor: c.line }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("phone.back")} onPress={onClose} hitSlop={10}>
          <Glass style={[styles.backBtn, { borderRadius: theme.radius }]} fallback={{ backgroundColor: c.panel, borderColor: c.line, borderWidth: 1 }}>
            <Icon name="back" size={20} color={c.fg} />
          </Glass>
        </Pressable>
        <Text numberOfLines={1} style={[styles.title, { color: c.fg, fontFamily: theme.font.display }]}>
          {cased(theme, p.name || t("phone.preset.new"))}
        </Text>
      </View>
      <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {/* What it does, in plain words. */}
        <View style={[styles.explain, { borderColor: c.line }]}>
          {explain(p, t).map((line) => (
            <Text key={line} style={[styles.explainLine, { color: c.fg2, fontFamily: theme.font.menu }]}>
              • {line}
            </Text>
          ))}
        </View>

        {label(t("eventTypes.name"))}
        <TextInput style={input} value={p.name} onChangeText={(name) => setP({ ...p, name })} placeholder={t("eventTypes.namePlaceholder")} placeholderTextColor={c.fg3} />
        {label(t("eventTypes.description"))}
        <TextInput style={input} value={p.description} onChangeText={(description) => setP({ ...p, description })} placeholderTextColor={c.fg3} />

        {label(t("eventTypes.usualPlaces"))}
        <MenuNote>{t("phone.preset.placesHint")}</MenuNote>
        {p.places.map((pl, i) => (
          <MenuRow
            key={`${pl.name}-${i}`}
            label={pl.name}
            value="×"
            onPress={() =>
              Alert.alert(pl.name, t("phone.preset.removePlace"), [
                { text: t("phone.capture.cancel"), style: "cancel" },
                { text: t("desktop.operator.remove"), style: "destructive", onPress: () => setP({ ...p, places: p.places.filter((_, j) => j !== i) }) },
              ])
            }
          />
        ))}
        <View style={styles.addRow}>
          <TextInput
            style={[input, styles.flex]}
            value={newPlace}
            onChangeText={setNewPlace}
            placeholder={t("phone.preset.addPlace")}
            placeholderTextColor={c.fg3}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (!newPlace.trim()) return;
              setP({ ...p, places: [...p.places, { name: newPlace.trim() }] });
              setNewPlace("");
            }}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!newPlace.trim()}
            onPress={() => {
              setP({ ...p, places: [...p.places, { name: newPlace.trim() }] });
              setNewPlace("");
            }}
            style={[styles.add, { backgroundColor: c.accent, opacity: newPlace.trim() ? 1 : 0.35 }]}
          >
            <Text style={{ color: c.onAccent, fontFamily: theme.font.menuBold, fontSize: 15 }}>{t("phone.preset.add")}</Text>
          </Pressable>
        </View>

        {label(t("phone.preset.grouping"))}
        {stepper(
          t("phone.preset.radiusName"),
          `${radius} m`,
          () => setP({ ...p, settings: { ...p.settings, radiusMeters: Math.max(50, radius - 50) } }),
          () => setP({ ...p, settings: { ...p.settings, radiusMeters: Math.min(1000, radius + 50) } }),
          scale((radius - 50) / 950),
        )}
        {stepper(
          t("phone.preset.dwellName"),
          `${dwell} min`,
          () => setP({ ...p, settings: { ...p.settings, minDwellMs: Math.max(1, dwell - 1) * 60_000 } }),
          () => setP({ ...p, settings: { ...p.settings, minDwellMs: Math.min(30, dwell + 1) * 60_000 } }),
          scale((dwell - 1) / 29),
        )}
        <MenuRow
          choice
          picked={(p.settings.transit ?? DEFAULTS.transit) === "nearest-in-time"}
          selected={(p.settings.transit ?? DEFAULTS.transit) === "nearest-in-time"}
          label={t("desktop.options.transit.nearest")}
          onPress={() => setP({ ...p, settings: { ...p.settings, transit: "nearest-in-time" } })}
        />
        <MenuRow
          choice
          picked={p.settings.transit === "unknown"}
          selected={p.settings.transit === "unknown"}
          label={t("desktop.options.transit.unknown")}
          onPress={() => setP({ ...p, settings: { ...p.settings, transit: "unknown" } })}
        />

        {label(t("settings.names.folders"))}
        {TEMPLATES.map((tpl) => (
          <MenuRow
            key={tpl}
            choice
            picked={template === tpl}
            selected={template === tpl}
            label={renderPathTemplate(tpl, { seq: 2, place: p.places[1]?.name ?? t("phone.preset.examplePlace"), date: "2026-06-14", operator: "Ana", event: p.name }).join(" / ")}
            onPress={() => setP({ ...p, output: { ...p.output, template: tpl } })}
          />
        ))}
        <MenuRow label={t("settings.grouping.gps")} value={gps ? t("common.on") : t("common.off")} onPress={() => setP({ ...p, output: { ...p.output, writeGps: !gps } })} />

        <View style={styles.more}>
          <MenuRow label={t("phone.preset.share")} onPress={() => void Share.share({ title: p.name, message: serializePreset({ ...p, builtIn: false }) })} />
          {changed && <MenuRow label={t("phone.preset.reset")} onPress={onReset} />}
          {!p.builtIn && !isNew && (
            <MenuRow
              label={t("eventTypes.delete")}
              onPress={() =>
                Alert.alert(p.name, t("phone.preset.deleteAsk"), [
                  { text: t("phone.capture.cancel"), style: "cancel" },
                  { text: t("eventTypes.delete"), style: "destructive", onPress: onDelete },
                ])
              }
            />
          )}
        </View>
      </ScrollView>
      <View style={[styles.foot, { borderTopColor: c.line }]}>
        <Pressable accessibilityRole="button" disabled={!p.name.trim()} onPress={() => onSave(p)} style={[styles.save, { borderColor: c.fg2, opacity: p.name.trim() ? 1 : 0.4 }]}>
          <Text style={{ color: c.fg, fontFamily: theme.font.menuBold, fontSize: 16 }}>{t("eventTypes.save")}</Text>
        </Pressable>
        <View style={styles.flex}>
          <MenuButton disabled={!p.name.trim()} onPress={() => onStart(p)}>
            {t("phone.preset.startWith")}
          </MenuButton>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  title: { flex: 1, fontSize: 20 },
  body: { padding: 16, paddingBottom: 24, gap: 6 },
  explain: { borderWidth: 1, padding: 12, gap: 4, marginBottom: 8 },
  explainLine: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 12, letterSpacing: 1.2, marginTop: 18, marginBottom: 2 },
  input: { fontSize: 18, borderBottomWidth: 2, paddingVertical: 8 },
  addRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  add: { paddingHorizontal: 16, paddingVertical: 10 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth },
  stepName: { flex: 1, fontSize: 17 },
  stepBtn: { width: 44, height: 40, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  stepSign: { fontSize: 22 },
  stepValue: { minWidth: 72, textAlign: "center", fontSize: 17 },
  more: { marginTop: 18 },
  foot: { flexDirection: "row", alignItems: "center", gap: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingLeft: 16 },
  save: { borderWidth: 1, paddingHorizontal: 18, paddingVertical: 14 },
});
