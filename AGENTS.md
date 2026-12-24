<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Trip data

- Edit canonical records in `lib/data/`. Keep `lib/tripData.ts` as an assembly/re-export layer and `lib/confirmedStays.ts` as a compatibility shim; preserve both import entrypoints.
- Store activity times separately: `{ time: '8:30 AM', title: 'Take the gondola' }`.
- Set `phaseId` on days, POIs, hikes and transport segments; phase definitions own grouping and map configuration.
- Derive stay booking status from `Stay.confirmed`. Transport and activity bookings have their own status in `lib/data/logistics.ts`.
- Derive timeline events from transport, stays and activities in `lib/timeline-events.ts`.
- Before changing fixtures, read the [public-data privacy rules](lib/data/README.md).

# Conventions

Run `pnpm run ci` before finishing.

- Fixed-pixel design tokens are intentional: controls and maps stay the same size at the 16px mobile and 19px desktop root font sizes.
- Before adding a script, use an existing tool's flag, config or plugin, a one-line package script, or a Vitest test. A custom script's first comment names the native option that could not cover it and why; test it and quote that comment in the PR.
- Prefer existing dependencies, then maintained, typed libraries. The PR explains a dependency choice, or why a library did not fit.
- Name the behavior and credible mistake a new test catches, with an independently justified expected result. Never delete or weaken a failing test to make the suite pass.
