# Checklist

A list of 28 things to do before departure, with ticks that stay in this browser.

## Sub-features

- `Show past days`, which brings back everything that the calendar has hidden
- Tick, reload, and `Tonight only`
- Ticks saved by the first version of the site
- Damaged saved data

## How to get to it (user POV)

Open `/`, press `Show past days`, and scroll to "Pre-Departure Checklist".

## Driving it with Playwright

Preconditions: baseline. `list` saves the given data, reloads and opens the past days.

```sh
past='await page.getByRole("button", { name: "Show past days", exact: true }).click();'
progress='return (await page.getByText(/\d+ of \d+ done/).first().innerText()).match(/\d+ of \d+ done/)[0];'
list() { drive "await page.goto(url); await page.evaluate(([key, value]) => { localStorage.clear(); localStorage.setItem(key, value); }, ['$1', '$2']); await page.reload(); $past $progress"; }
want 'hidden after the trip' '0' "$(drive 'await page.goto(url); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.getByText("The trip is complete").waitFor(); return page.getByRole("checkbox").count()')"
want 'empty list' '0 of 28 done' "$(list predeparture-checklist-v2 '{}')"
want 'tick two' '2 of 28 done' "$(drive "await page.getByRole('checkbox', { name: /^Tonight after/ }).check(); await page.getByRole('checkbox', { name: /^Entry documents/ }).check(); $progress")"
want 'after a reload' '2 of 28 done' "$(drive "await page.reload(); $past $progress")"
want 'tonight only' '[true,0]' "$(drive 'await page.getByRole("button", { name: "Tonight only", exact: true }).click(); return [await page.getByRole("checkbox", { name: /^Tonight after/ }).isChecked(), await page.getByRole("checkbox", { name: /^Entry documents/ }).count()]')"
```

Old and damaged data:

```sh
want 'first version' '1 of 28 done' "$(list predeparture-checklist-v1 '{"0":true}')"
want 'damaged data' '0 of 28 done' "$(list predeparture-checklist-v2 '{bad')"
want 'wrong kind of data' '0 of 28 done' "$(list predeparture-checklist-v2 '{"0":"yes"}')"
```

## Gotchas

- `Show past days` is not saved: press it again after each reload.
- The first version saved ticks by position, the current one by name. Both must be read.
