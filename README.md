# Austria Expedition

A public travel companion for the September 5–14, 2026 Austria itinerary: regional maps, daily plans, transport and stays, hike details, packing, weather, and read-only WebMCP access.

[Explore the trip](https://vienna-travel.vercel.app) · [Timeline](https://vienna-travel.vercel.app/timeline) · [Packing](https://vienna-travel.vercel.app/packing)

![Illustrated journey from Vienna through the Austrian lakes and Alps](docs/images/austria-expedition-cover.png)

## Run locally

Use the Node.js version in [`.node-version`](.node-version) and the pnpm version pinned by `packageManager` in [`package.json`](package.json).

```bash
git clone https://github.com/aranlucas/vienna-travel.git
cd vienna-travel
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL printed by Portless (normally `https://vienna-travel.localhost`; worktrees can get a branch-specific hostname). On first run it may request `sudo` to bind port 443 and trust a local certificate. `pnpm dev` checks [`.env.schema`](.env.schema) with [Varlock](https://varlock.dev) and gets the CARTO key from Infisical, using a login in the maintainer's macOS Keychain. Without that login, run `NO_INFISICAL=true pnpm dev`; maps work without a key, and `NEXT_PUBLIC_CARTO_BASEMAP_KEY` optionally adds one to the CARTO tile requests.

## Adapt the itinerary

Edit the source records in [`lib/data/`](lib/data/), following the [public-data privacy boundary](lib/data/README.md) and [data conventions](AGENTS.md#trip-data). Keep traveler-specific confirmations in an encrypted private system.

After changing driving waypoints, train waypoints or train relation IDs, refresh [`lib/staticRoutes.json`](lib/staticRoutes.json) from the repository root. This needs `tsx` on PATH; it is not a project dependency:

```bash
tsx scripts/prefetch-routes.ts
```

The script contacts OSRM and the OpenStreetMap API. Use `--train-only` only when driving data is unchanged, and review the route changes before committing.

The Seebensee GPX does not match the planned gondola-start hike. Reference tracks must remain download-only; they must not replace the itinerary's map or statistics.

A forecast or GPX track does not establish current trail access, lift operation or safe alpine conditions. Confirm conditions and reservations with their providers. See the [security policy](SECURITY.md) for private reporting.

## Checks

```bash
pnpm exec e2e-web install chromium   # once; add --with-deps on Linux
pnpm run ci
```
