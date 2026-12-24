---
name: verify
description: Verify the Austria trip site by running the production build and driving its checklist, timeline, phase maps and WebMCP tools in a headless browser. Use before shipping a change to app/, components/ or lib/, including itinerary data; skip for docs-only or test-only changes.
---

# Verify vienna-travel

`pnpm run ci` covers the suites. This drives the site a traveler and a browser agent use. No secrets. Run everything from the repository root in one shell.

## Launch

```sh
OUT=$(mktemp -d)
pnpm install --frozen-lockfile && pnpm build
pnpm exec next start --hostname 127.0.0.1 --port 4403 > $OUT/app.log 2>&1 & APP=$!
curl -s -o /dev/null -w '%{http_code}\n' --retry 40 --retry-delay 1 --retry-connrefused http://127.0.0.1:4403/
pw() { (cd "$OUT" && npx -y @playwright/cli@latest -s=vienna "$@"); }
done_count() { pw --raw eval "document.body.innerText.match(/\d+ of \d+ done/)[0]"; }
tool() { pw --raw eval "(async () => { const c = document.modelContext; const t = (await c.getTools()).find(t => t.name === '$1'); return c.executeTool(t, $2).then(r => String(r).slice(0, 300), e => 'ERROR ' + e.message) })()"; }
```

Ready at `200`. If port 4403 is taken, change it everywhere; `$OUT/app.log` must say `Ready`, or you are driving someone else's server.

## Drive

The trip is over, so past days, phase tabs and the checklist stay hidden until `Show past days`.

1. Checklist: ticks survive a reload, a legacy v1 tick is still read, and damaged storage resets the list. Expect `1 of 28`, `1 of 28`, `1 of 28`, `0 of 28`.

   ```sh
   past() { pw click "getByRole('button', { name: 'Show past days' })"; }
   pw open http://127.0.0.1:4403/; past
   pw click "getByRole('checkbox', { name: /^Tonight after/ })"; done_count
   pw reload; past; done_count
   pw localstorage-delete predeparture-checklist-v2; pw localstorage-set predeparture-checklist-v1 '{"0":true}'; pw reload; past; done_count
   pw localstorage-set predeparture-checklist-v2 '{bad'; pw reload; past; done_count
   ```

2. Phases: the tab swaps the panel and its map. Expect a Tyrolean heading. Look at the picture for the route line and markers.

   ```sh
   pw click "getByRole('tab', { name: /^Tyrolean Alps/ })"
   pw --raw eval "document.querySelector('[role=tabpanel] h2').textContent"
   pw screenshot --filename=phase.png
   ```

3. Timeline filter: `Trains` leaves only train days.

   ```sh
   pw goto http://127.0.0.1:4403/timeline; past
   pw click "getByRole('button', { name: 'Trains', exact: true })"
   pw screenshot --full-page --filename=trains.png
   ```

4. WebMCP tools, through the page's own `document.modelContext` (`pw webmcp-list` misses them: the site installs a polyfill). The first two return data. The last two return `ERROR Tool execution failed.`: the polyfill hides the message the tool throws.

   ```sh
   pw goto http://127.0.0.1:4403/
   tool get_day_plan "{ date_or_day: '2026-09-10' }"
   tool search_trip_plan "{ query: 'hallstatt' }"
   tool get_day_plan "{ date_or_day: '2026-09-30' }"
   tool search_trip_plan "{ query: '--' }"
   ```

5. Mid-trip with a weather outage. The browser only asks for weather while a trip day remains, so move its clock to September 10 first. Expect `temporarily unavailable`, one console error for the stubbed 503, and a `Happening now` card for the 8:00 AM Almbahn.

   ```sh
   pw run-code "async page => { await page.clock.setFixedTime('2026-09-10T06:00:00Z') }"
   pw route "**/api/weather" --status=503 --body='{"error":"down"}'; pw reload
   pw find "temporarily unavailable"
   pw --raw eval "document.querySelector('[aria-label=\"Next important trip event\"]').innerText"
   pw console error; pw unroute
   ```

After an itinerary edit, call `get_day_plan` for that date and compare it with the timeline page: both read `lib/data/`. A live forecast cannot be seen locally, because every trip date has passed on the server's clock. Map tiles need network; without it, markers and routes still draw on a blank background.

## Clean up

```sh
pw close; kill $APP
```

Screenshots stay in `$OUT`.

## Report

List the journeys driven, the values printed, and the screenshot paths. If the build or start failed, quote the error from the terminal or `$OUT/app.log`.
