import { formatPosition, live, removeItem, upsertItem, type ProfileCamera, type ProfilePlace, type ShootyProfile, NAME_MAX } from "@shooty/core";
import { useState } from "react";
import { useI18n } from "../i18n";
import { IconButton, Select, TextAction } from "../ui";
import { AddPlace } from "./AddPlace";

/**
 * "My cameras" and "My places" from the profile, the same in the setup and in Settings ›
 * Sessions. Each change goes through onChange with the item stamped, so it syncs.
 */
export function MyCameras({ profile, onChange, owners = false }: { profile: ShootyProfile; onChange(next: ShootyProfile): void; owners?: boolean }) {
  const { t } = useI18n();
  const [probing, setProbing] = useState(false);
  const cameras = live(profile.cameras);
  const members = live(profile.team).filter((m) => m.name.trim());
  const withOwner = owners && members.length > 0;
  const put = (c: ProfileCamera) => onChange({ ...profile, cameras: upsertItem<ProfileCamera>(profile.cameras, c) });

  return (
    <div className="ob-list">
      {cameras.length === 0 && <p className="meta">{t("settings.cameras.empty")}</p>}
      {cameras.map((c) => (
        <div key={c.id} className={`ob-row camera-row ${withOwner ? "with-owner" : ""}`}>
          <span className="ob-camera">{c.label}</span>
          <input maxLength={NAME_MAX}
            className="text-input"
            value={c.nickname ?? ""}
            placeholder={t("ob.cameras.nickname")}
            aria-label={`${t("ob.cameras.nickname")}: ${c.label}`}
            onChange={(e) => put({ ...c, nickname: e.target.value })}
          />
          {withOwner && (
            <Select<string>
              label={`${t("settings.cameras.owner")}: ${c.label}`}
              value={c.owner ?? ""}
              onChange={(owner) => put({ ...c, owner: owner || undefined })}
              options={[{ value: "", label: t("settings.cameras.noOwner") }, ...members.map((m) => ({ value: m.name, label: m.name }))]}
            />
          )}
          <IconButton icon="x" size={13} label={`${t("desktop.operator.remove")}: ${c.nickname || c.label}`} onClick={() => onChange({ ...profile, cameras: removeItem(profile.cameras, c.id) })} />
        </div>
      ))}
      <div className="actions">
        <TextAction
          disabled={probing}
          onClick={async () => {
            const [folder] = await window.shooty.pickFolders();
            if (!folder) return;
            setProbing(true);
            try {
              let list = profile.cameras;
              for (const body of await window.shooty.probeCameras(folder)) if (!list.some((c) => c.id === body.id && !c.deleted)) list = upsertItem<ProfileCamera>(list, { id: body.id, label: body.label });
              onChange({ ...profile, cameras: list });
            } finally {
              setProbing(false);
            }
          }}
        >
          {probing ? t("ob.cameras.reading") : `${t("ob.cameras.fromCard")} ›`}
        </TextAction>
      </div>
    </div>
  );
}

export function MyPlaces({ profile, onChange, editable = false }: { profile: ShootyProfile; onChange(next: ShootyProfile): void; editable?: boolean }) {
  const { t, intlLocale } = useI18n();
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState<ProfilePlace | null>(null);
  const places = live(profile.places);
  const where = (p: ProfilePlace) =>
    p.lat !== undefined && p.lon !== undefined ? `${formatPosition({ lat: p.lat, lon: p.lon }, intlLocale)} · ${p.radiusMeters} m` : t("ob.places.noPosition");

  return (
    <div className="ob-list">
      {places.length === 0 && <p className="meta">{t("settings.places.empty")}</p>}
      {places.map((p) => (
        <div key={p.id} className="ob-row">
          {editable ? (
            <span className="place-edit">
              <input maxLength={NAME_MAX}
                className="text-input"
                value={p.name}
                aria-label={`${t("desktop.place.name")}: ${p.name}`}
                spellCheck={false}
                autoComplete="off"
                onChange={(e) => onChange({ ...profile, places: upsertItem<ProfilePlace>(profile.places, { ...p, name: e.target.value }) })}
              />
              <span className="place-where">
                <span className="meta num">{where(p)}</span>
                <TextAction onClick={() => setMoving(p)}>{t("desktop.place.setPosition")}</TextAction>
              </span>
            </span>
          ) : (
            <span className="ob-place">
              {p.name}
              <span className="meta num"> · {where(p)}</span>
            </span>
          )}
          <IconButton icon="x" size={13} label={`${t("desktop.operator.remove")}: ${p.name}`} onClick={() => onChange({ ...profile, places: removeItem(profile.places, p.id) })} />
        </div>
      ))}
      <div className="actions">
        <TextAction onClick={() => setAdding(true)}>+ {t("desktop.place.add")}</TextAction>
      </div>
      <AddPlace
        locating
        open={moving !== null}
        initial={moving ? { name: moving.name, radiusMeters: moving.radiusMeters, ...(moving.lat !== undefined && moving.lon !== undefined ? { position: { lat: moving.lat, lon: moving.lon } } : {}) } : undefined}
        defaultRadius={150}
        onClose={() => setMoving(null)}
        onAdd={(n) => {
          if (!moving || !n.position) return;
          onChange({ ...profile, places: upsertItem<ProfilePlace>(profile.places, { ...moving, name: n.name, radiusMeters: n.radiusMeters, lat: n.position.lat, lon: n.position.lon }) });
        }}
      />
      <AddPlace
        open={adding}
        defaultRadius={150}
        onClose={() => setAdding(false)}
        onAdd={(n) =>
          onChange({
            ...profile,
            places: upsertItem<ProfilePlace>(profile.places, {
              id: crypto.randomUUID(),
              name: n.name,
              radiusMeters: n.radiusMeters,
              ...(n.position ? { lat: n.position.lat, lon: n.position.lon } : {}),
            }),
          })
        }
      />
    </div>
  );
}
