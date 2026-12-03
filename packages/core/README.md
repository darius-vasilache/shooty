# @shooty/core

Shared, dependency-light TypeScript used by the Shooty phone app, desktop app and editor plugins. Pure logic, no file system or network access.

| Module | What it does |
|---|---|
| `report` | The `.shooty` report format (zod schema, `parseReport`) |
| `clock` | Camera clock → phone clock from sync points, with drift correction |
| `qr` | Payload of the live sync QR code |
| `track` | Position at a given time, stay detection |
| `cluster` | DBSCAN over coordinates |
| `organize` | Decides which place every photo/clip belongs to and builds the groups |
| `paths` | Folder templates like `{date}/{seq} - {place}/{operator}`, safe on every OS |
| `telemetry` | The complete list of optional, anonymous statistics that can ever be sent |

```bash
pnpm test        # vitest
pnpm typecheck
pnpm build       # → dist/
```
