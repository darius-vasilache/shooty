# Bundled map

- `base.json`: land, country borders and populated places from [Natural Earth](https://www.naturalearthdata.com/) 1:50m (public domain), coordinates rounded to ~100 m.
- `fonts/`: Noto Sans glyph ranges for MapLibre labels, from [protomaps/basemaps-assets](https://github.com/protomaps/basemaps-assets) (SIL Open Font License 1.1, see `fonts/OFL.txt`).

Rebuild with `node scripts/build-basemap.mjs`.

Region packs are downloaded by the user from the daily [Protomaps](https://protomaps.com/) planet build: map data © OpenStreetMap contributors, ODbL.
