# Timeline

`/timeline` lists every event of the trip in order: flights, trains, drives, hotels, hikes and activities.

## Sub-features

- Filters
- Jump to a date and time
- The event that happens now, on the home page

## How to get to it (user POV)

"Trip Timeline" at the top of `/`.

## Driving it with Playwright

Preconditions: baseline.

```sh
past='await page.getByRole("button", { name: "Show past days", exact: true }).click();'
want 'nothing ahead' '0' "$(drive 'await page.goto(url + "/timeline"); await page.getByText("No upcoming events match").waitFor(); return page.locator("article").count()')"
want 'all events' '[96,11]' "$(drive "$past return [await page.locator('article').count(), await page.getByRole('navigation', { name: 'Jump to trip date' }).getByRole('link').count()]")"
want 'trains' '["Monday, Sep 07","Tuesday, Sep 08","Sunday, Sep 13"]' "$(drive 'await page.getByRole("button", { name: "Trains", exact: true }).click(); return page.locator("[id^=timeline-day-] h2").allInnerTexts()')"
want 'only trains' '[4,4]' "$(drive 'return [await page.locator("article").count(), await page.locator("article").getByText("Train", { exact: true }).count()]')"
shot trains true
want 'hotels' '[10,10]' "$(drive 'await page.getByRole("button", { name: "Hotels", exact: true }).click(); return [await page.locator("article").count(), await page.locator("article").getByText(/^Check (In|Out)$/).count()]')"
```

Jump to September 10 at 8:00, from the hidden state: the past days open and the gondola scrolls into view.

```sh
want 'jump' 'at the top: Ehrwalder Almbahn up; start walking around 8:20' "$(drive 'await page.reload(); await page.getByRole("textbox", { name: "Date" }).fill("2026-09-10"); await page.getByLabel("Time").fill("08:00"); const settled = page.evaluate(() => new Promise(done => document.addEventListener("scrollend", () => done(true), { once: true }))); await page.getByRole("button", { name: "Jump", exact: true }).click(); await settled; const event = page.locator("[id^=timeline-event-]").filter({ hasText: "Ehrwalder Almbahn up" }); const top = await event.evaluate(node => node.getBoundingClientRect().top); return (top >= 0 && top < 300 ? "at the top: " : "at " + top + ": ") + await event.getByRole("heading").innerText()')"
want 'picker icons are light' '["dark","dark"]' "$(drive 'return page.locator("input[type=date], input[type=time]").evaluateAll(inputs => inputs.map(input => getComputedStyle(input).colorScheme))')"
shot jump
```

In mid-trip the home page shows what happens now. Move the browser's clock to 8:00 in Austria on September 10, then put it back.

```sh
drive 'await page.route("**/api/weather", route => route.fulfill({ status: 503, json: {} })); await page.clock.setFixedTime("2026-09-10T06:00:00Z")' > /dev/null
want 'happening now' 'Happening now | Ehrwalder Almbahn up; start walking around 8:20 | Thursday, Sep 10 · 8:00 AM' "$(drive 'await page.goto(url); const card = page.getByLabel("Next important trip event"); await card.waitFor(); return (await card.evaluate(node => [...node.querySelectorAll("p, h2, h3, div")].filter(part => part.children.length === 0).map(part => part.textContent.trim()))).slice(0, 3).join(" | ")')"
drive 'await page.unroute("**/api/weather"); await page.clock.setSystemTime(new Date())' > /dev/null
```

## Gotchas

- The page follows Austria's time, whatever the computer's time zone is.
- After an itinerary edit the counts change. Count them in `lib/data/`.
- `setFixedTime` stops the clock, and map and scroll animations with it. `setSystemTime` starts it again.
