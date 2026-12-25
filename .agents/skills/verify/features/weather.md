# Weather

Each trip day shows a forecast when there is one, and typical September weather when there is not.

## Sub-features

- `/api/weather`, which asks Open-Meteo only for days that are still to come
- The outlook on the home page, with °F and °C
- An outage in mid-trip
- Seasonal guidance, which must not look like a forecast

## How to get to it (user POV)

"Weather" at the top of `/`.

## Driving it with Playwright

Preconditions: baseline. The trip is over, so the real route calls nobody and gives no forecast for all ten days.

```sh
want 'weather route' '[10,["outside-window"]]' "$(web "$URL/api/weather" | jq -c '[(.days | length), ([.days[].status] | unique)]')"
day10='const day = page.locator("#weather-outlook summary, summary").filter({ hasText: "Sept 10" }).first(); await day.waitFor(); return (await day.innerText()).replace(/\s+/g, " ");'
SEASONAL=$(drive "await page.goto(url); await page.getByRole('button', { name: 'Show past days', exact: true }).click(); await page.getByText('Seasonal guidance loaded').waitFor(); $day10"); echo "$SEASONAL"
has 'badge' SEASONAL "$SEASONAL"
lacks 'no forecast badge' FORECAST "$SEASONAL"
has 'forecast saved in the itinerary' 'SAVED FORECAST' "$(drive 'return page.locator("#weather-outlook summary").filter({ hasText: "Sept 8" }).innerText()')"
```

The browser asks for weather only during the trip. Move its clock to September 10. First add a forecast for that day to the real answer, then cut the weather.

```sh
drive 'await page.clock.setFixedTime("2026-09-10T06:00:00Z"); await page.route("**/api/weather", async route => { const body = await (await route.fetch()).json(); const at = "2026-09-10T05:59:00Z"; body.checkedAt = at; body.days = body.days.map(day => day.isoDate === "2026-09-10" ? { isoDate: day.isoDate, scope: day.scope, status: "forecast", fetchedAt: at, values: { weather: "Light rain", weatherHighC: 10, weatherLowC: 5, weatherForecastLeadDays: 0 } } : day); await route.fulfill({ json: body }); });' > /dev/null
FORECAST=$(drive "await page.goto(url); await page.waitForLoadState('networkidle'); $day10"); echo "$FORECAST"
has 'in °F' '50° / 41°' "$FORECAST"
CELSIUS=$(drive "await page.getByRole('button', { name: '°C' }).click(); $day10"); echo "$CELSIUS"
has 'in °C' '10° / 5°' "$CELSIUS"
has 'in °C after a reload' '10° / 5°' "$(drive "await page.reload(); await page.waitForLoadState('networkidle'); $day10")"
drive 'await page.evaluate(() => localStorage.clear()); await page.unroute("**/api/weather"); await page.route("**/api/weather", route => route.fulfill({ status: 503, json: { error: "down" } }));' > /dev/null
OUTAGE=$(drive "await page.goto(url); await page.getByText('Latest weather is temporarily unavailable').waitFor(); $day10"); echo "$OUTAGE"
has 'outage shown' UNAVAILABLE "$OUTAGE"
drive 'await page.getByText("Latest weather is temporarily unavailable").scrollIntoViewIfNeeded()' > /dev/null
shot outage
drive 'await page.unroute("**/api/weather"); await page.clock.setSystemTime(new Date())' > /dev/null
```

## Gotchas

- Each day in the answer has a `scope`. The browser drops a forecast whose `scope` does not match, so change the real answer instead of writing a new one.
- A live forecast cannot be seen here: every trip day has passed on the server's clock. `pnpm test:run` covers that code.
