# Features

| File | Covers | Run it for a change to |
| --- | --- | --- |
| [checklist.md](checklist.md) | Past days switch, checklist and its saved state | `components/planning`, `checklist-store`, `logistics` |
| [phases-and-maps.md](phases-and-maps.md) | Phase tabs, maps, page widths | `components/phases`, `components/map`, `hike`, styles |
| [timeline.md](timeline.md) | Filters, jump to a time, current event | `components/timeline`, `timeline-events`, `trip-clock` |
| [weather.md](weather.md) | Forecast, outage, seasonal guidance | `components/weather`, `lib/weather*`, `api/weather` |
| [browser-agent.md](browser-agent.md) | WebMCP tools and their error messages | `components/webmcp`, itinerary data |

Baseline for every file: Launch and Doctor passed in this shell, and Helpers are loaded. The files do not depend on each other.

Proof rules: a `want` or `has` line proves a step only when it says `ok`. Expected values are written out, not read from the app. A picture counts after you have opened it.

The trip is over, so past days, phase tabs and the checklist stay hidden until `Show past days`.
