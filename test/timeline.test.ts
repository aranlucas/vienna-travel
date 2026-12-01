import { expect, it } from "vitest";
import { buildTimelineEvents } from "@/lib/timeline-events";

it("puts rail and return-flight events in itinerary order with unique anchors", () => {
  const events = buildTimelineEvents();
  const ids = events.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);

  const travelIds = new Set([
    "train-schafberg-ascent",
    "flight-vie-fra",
    "layover-fra",
    "flight-fra-sea",
  ]);

  expect(events.filter(({ id }) => travelIds.has(id))).toMatchObject([
    { id: "train-schafberg-ascent", type: "train", date: "2026-09-08", sortTime: 555 },
    { id: "flight-vie-fra", sortTime: 480 },
    { id: "layover-fra", sortTime: 570 },
    { id: "flight-fra-sea", sortTime: 645 },
  ]);
});
