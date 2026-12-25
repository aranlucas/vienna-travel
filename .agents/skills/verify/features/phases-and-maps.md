# Phases and maps

The trip has four phases. Each tab has its own map, stays, hikes and days. A second map at the top shows the whole route.

## Sub-features

- Phase tabs
- Driving, train and hiking lines, and markers
- Phone and desktop width on all three pages

## How to get to it (user POV)

Open `/`, press `Show past days`, and scroll to "The Itinerary".

## Driving it with Playwright

Preconditions: baseline. Each tab must show its own heading, a marker for each place and hike in `lib/data/`, and its lines: orange for driving, green for a hike, other colors for day routes.

```sh
past='await page.getByRole("button", { name: "Show past days", exact: true }).click();'
phase() { drive "await page.goto(url); $past await page.getByRole('tab', { name: /^\\W*$1/ }).click(); const panel = page.getByRole('tabpanel'); await panel.locator('.leaflet-marker-icon').first().waitFor(); const lines = kind => panel.locator('.leaflet-overlay-pane path[stroke=\"' + kind + '\"]').count(); return [await panel.getByRole('heading', { level: 2 }).first().innerText(), await panel.locator('.leaflet-marker-icon').count(), await panel.locator('.leaflet-overlay-pane path').evaluateAll(all => [...new Set(all.map(path => path.getAttribute('stroke')))].sort())]"; }
want 'city walks' '["Imperial Vienna",16,["#22d3ee","#f472b6"]]' "$(phase Vienna)"
want 'driving' '["Turquoise Lakes",11,["#fb923c"]]' "$(phase Salzkammergut)"
want 'last phase' '["Achensee & Return",6,["#22d3ee","#fb923c"]]' "$(phase Achensee)"
want 'driving and a hike' '["Tyrolean Alps",9,["#4a7c59","#fb923c"]]' "$(phase Tyrolean)"
want 'whole route' '["#22d3ee","#fb923c"]' "$(drive 'const map = page.locator(".leaflet-container").first(); await map.scrollIntoViewIfNeeded(); await map.locator(".leaflet-overlay-pane path").first().waitFor(); return [...new Set(await map.locator(".leaflet-overlay-pane path").evaluateAll(all => all.map(path => path.getAttribute("stroke"))))].sort()')"
drive 'await page.getByRole("tabpanel").locator(".leaflet-container").scrollIntoViewIfNeeded()' > /dev/null
shot phase
```

Each page at 390 and 1280 px, past days open: nothing may be wider than the window, and the page must log no error. Open the pictures.

```sh
drive 'page.removeAllListeners("console"); page.seen = []; page.on("console", m => m.type() === "error" && page.seen.push(m.text())); page.on("pageerror", e => page.seen.push(String(e)))' > /dev/null
page_at() { drive "page.seen.length = 0; await page.setViewportSize({ width: $2, height: 844 }); await page.goto(url + '/$1'); await page.waitForLoadState('networkidle'); if ('$1' !== 'packing') { $past } return [await page.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth)), await page.getByRole('heading', { level: 1 }).first().isVisible(), page.seen]"; }
for slug in '' timeline packing; do for width in 390 1280; do
  want "/$slug at $width" "[$width,true,[]]" "$(page_at "$slug" "$width")"
  shot "page-$slug-$width" true
done; done
```

## Gotchas

- A hike whose track is only a reference has a marker and no line.
- Tiles are one drawn pixel, so maps have a plain background. Look at the lines and markers.
