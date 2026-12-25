# Browser agent

An agent in the visitor's browser can read the trip through four WebMCP tools, on the home page only.

## Sub-features

- Overview, one day, weather, and search
- Errors that tell the agent what to change

## How to get to it (user POV)

Open `/` with a browser agent and ask about the trip. The site installs a polyfill where the browser has no `document.modelContext`.

## Driving it with Playwright

Preconditions: baseline. `call TOOL INPUT` calls the page's own `document.modelContext`, as an agent does.

```sh
drive 'await page.goto(url); await page.waitForFunction(async () => (await document.modelContext?.getTools())?.length === 4)' > /dev/null
want 'tools' '["get_day_plan","get_trip_overview","get_weather_outlook","search_trip_plan"]' "$(drive 'return page.evaluate(async () => (await document.modelContext.getTools()).map(tool => tool.name).sort())')"
call() { drive "return page.evaluate(async ([name, input]) => { const context = document.modelContext; const tool = (await context.getTools()).find(tool => tool.name === name); return context.executeTool(tool, input).catch(error => JSON.stringify({ thrown: error.message })); }, ['$1', $2])"; }
want 'overview' '["Austria Expedition",4,8,3]' "$(call get_trip_overview '{}' | jq -c '[.trip.title, (.phases | length), (.booked | length), (.stillToBook | length)]')"
want 'day by date' '["2026-09-10","tyrol"]' "$(call get_day_plan '{ date_or_day: "2026-09-10" }' | jq -c '[.isoDate, .phaseId]')"
want 'day by number' '2026-09-05' "$(call get_day_plan '{ date_or_day: "Day 1" }' | jq -r .isoDate)"
want 'day by month and date' '2026-09-10' "$(call get_day_plan '{ date_or_day: "9/10" }' | jq -r .isoDate)"
want 'weather, one day' '2026-09-10' "$(call get_weather_outlook '{ date_or_day: "2026-09-10" }' | jq -r .isoDate)"
want 'weather, day is null' '10' "$(call get_weather_outlook '{ date_or_day: null }' | jq length)"
want 'weather, all days' '10' "$(call get_weather_outlook '{}' | jq length)"
want 'search' '["2026-09-08"]' "$(call search_trip_plan '{ query: "hallstatt" }' | jq -c '[.matches[].id]')"
```

Errors come back as a result with `isError`, and the text says what to change:

```sh
failure() { call "$1" "$2" | jq -r 'if .isError == true then .content[0].text else tojson end'; }
want 'no such day' 'No trip day matched "2026-09-30". Available dates are 2026-09-05, 2026-09-06, 2026-09-07, 2026-09-08, 2026-09-09, 2026-09-10, 2026-09-11, 2026-09-12, 2026-09-13, 2026-09-14.' "$(failure get_day_plan '{ date_or_day: "2026-09-30" }')"
want 'day before the trip' 'No trip day matched "Sept 1".' "$(failure get_weather_outlook '{ date_or_day: "Sept 1" }' | sed 's/ Available.*//')"
want 'empty search' 'Search query must contain at least two characters.' "$(failure search_trip_plan '{ query: "--" }')"
want 'wrong type' 'date_or_day must be text.' "$(failure get_day_plan '{ date_or_day: 10 }')"
```

## Gotchas

- `playwright-cli webmcp-list` does not see these tools, because the site brings its own polyfill.
- A tool that throws gives the agent only `Tool execution failed.` Return the message instead.
- After an itinerary edit, compare `get_day_plan` for that date with `/timeline`: both read `lib/data/`.
