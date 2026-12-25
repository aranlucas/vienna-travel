// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { DayPlan } from "@/lib/tripData";

const day = (date: number, label: string): DayPlan => ({
  isoDate: `2026-09-${date}`,
  date: `Sept ${date}`,
  dayLabel: label,
  title: `Synthetic day ${label}`,
  phaseId: "test",
  activities: [],
  weather: "Seasonal guidance",
});

const props = {
  trip: { title: "Trip", subtitle: "Test", dates: "September", totalDays: 2, travelers: 2 },
  phases: [],
  days: [day(10, "Day 6"), day(11, "Day 7")],
  bookings: [],
  liveChecks: [],
};

// Through the real context: it hides the message of a thrown error from the calling agent.
async function call(name: string, input: Record<string, string | number | null>) {
  const context = document.modelContext;
  const tool = (await context?.getTools())?.find((candidate) => candidate.name === name);

  if (!context || !tool) {
    throw new Error(`Missing tool: ${name}`);
  }

  const result: unknown = JSON.parse((await context.executeTool(tool, input)) ?? "null");

  return result;
}

const failure = (text: string) => ({ content: [{ type: "text", text }], isError: true });

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const { TripWebMcp } = await import("@/components/webmcp/trip-web-mcp");
  const { LiveWeatherContext } = await import("@/components/weather/live-weather-context");

  const weather = {
    days: props.days,
    error: null,
    isLoading: false,
    isRefreshing: false,
    refreshedAt: null,
    refresh: async () => {},
  };

  render(
    <LiveWeatherContext value={weather}>
      <TripWebMcp {...props} />
    </LiveWeatherContext>,
  );
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(Document.prototype, "modelContext");
  Reflect.deleteProperty(globalThis, "ModelContext");
  vi.unstubAllGlobals();
});

it.each(["get_day_plan", "get_weather_outlook"])(
  "%s tells the agent which dates exist when no day matches",
  async (name) => {
    expect(await call(name, { date_or_day: "2026-09-30" })).toEqual(
      failure('No trip day matched "2026-09-30". Available dates are 2026-09-10, 2026-09-11.'),
    );
  },
);

it("search_trip_plan tells the agent that the query is too short", async () => {
  expect(await call("search_trip_plan", { query: "--" })).toEqual(
    failure("Search query must contain at least two characters."),
  );
});

it("names the field when an agent sends a number instead of text", async () => {
  expect(await call("get_day_plan", { date_or_day: 10 })).toEqual(
    failure("date_or_day must be text."),
  );
  expect(await call("search_trip_plan", { query: 42 })).toEqual(failure("query must be text."));
});

it.each(["Sept 1", "2026-09-1"])(
  "does not answer %s with the plan of September 10",
  async (date) => {
    expect(await call("get_day_plan", { date_or_day: date })).toHaveProperty("isError", true);
  },
);

it("still finds a day by date, label and number", async () => {
  expect(await call("get_day_plan", { date_or_day: "Sept 11" })).toHaveProperty(
    "dayLabel",
    "Day 7",
  );
  expect(await call("get_day_plan", { date_or_day: "day 6" })).toHaveProperty("dayLabel", "Day 6");
});

it.each(["9/10", "9-10", "09/10"])("reads %s as September 10", async (date) => {
  expect(await call("get_day_plan", { date_or_day: date })).toHaveProperty("dayLabel", "Day 6");
});

it("gives the weather of all days when the optional day is null", async () => {
  expect(await call("get_weather_outlook", { date_or_day: null })).toHaveLength(2);
});
