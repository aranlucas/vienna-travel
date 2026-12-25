// @vitest-environment jsdom
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TripProgressContext } from "@/components/planning/trip-progress-context";
import { LiveWeatherContext } from "@/components/weather/live-weather-context";
import { TripWeatherOutlook } from "@/components/weather/trip-weather-outlook";
import type { DayPlan } from "@/lib/tripData";

const day: DayPlan = {
  isoDate: "2026-09-10",
  date: "Sept 10",
  dayLabel: "Day 6",
  title: "Synthetic day",
  phaseId: "test",
  activities: [],
  weather: "Typical September weather",
  weatherLocation: { name: "Synthetic location", coordinates: { lat: 1, lng: 2 } },
};

function badges(shown: DayPlan) {
  const weather = {
    days: [shown],
    error: null,
    isLoading: false,
    isRefreshing: false,
    refreshedAt: null,
    refresh: async () => {},
  };

  const progress = { today: "2026-09-20", clock: null, showPast: true, setShowPast: () => {} };

  const { getByText } = render(
    <TripProgressContext value={progress}>
      <LiveWeatherContext value={weather}>
        <TripWeatherOutlook />
      </LiveWeatherContext>
    </TripProgressContext>,
  );

  return getByText(/Synthetic day/).closest("summary")?.textContent;
}

afterEach(cleanup);

// A traveler must not read September averages as a forecast for the day.
it("labels a day without a forecast as seasonal guidance", () => {
  const shown = badges({ ...day, weatherSource: "historical", weatherStatus: "outside-window" });

  expect(shown).toContain("Seasonal");
  expect(shown).not.toContain("Forecast");
});

it("labels a day with a loaded forecast by its lead time", () => {
  const shown = badges({
    ...day,
    weatherSource: "forecast",
    weatherStatus: "forecast",
    weatherForecastLeadDays: 2,
    weatherHighC: 20,
    weatherLowC: 10,
  });

  expect(shown).toContain("2-day short range");
});

it("labels a forecast saved in the itinerary as saved, not as a live forecast", () => {
  const shown = badges({ ...day, weatherSource: "forecast", weatherStatus: "outside-window" });

  expect(shown).toMatch(/Saved forecast$/);
});
