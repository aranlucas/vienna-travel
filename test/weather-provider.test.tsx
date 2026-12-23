// @vitest-environment jsdom
import React, { act, useEffect } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TripProgressProvider } from "@/components/planning/trip-progress";
import { LiveWeatherPage } from "@/components/weather/live-weather-provider";
import { useLiveWeather } from "@/components/weather/live-weather-context";
import { weatherScope } from "@/lib/weather-snapshot";
import type { DayPlan } from "@/lib/tripData";
import { WEATHER_REQUEST_TIMEOUT_MS } from "@/lib/weather-client";

const now = new Date("2026-10-02T08:00:00Z");

const day: DayPlan = {
  isoDate: "2026-10-02",
  date: "Test day",
  dayLabel: "Test day",
  title: "Synthetic day",
  phaseId: "test",
  activities: [],
  weather: "Seasonal guidance",
  weatherSource: "historical",
  weatherLocation: { name: "Synthetic location", coordinates: { lat: 1, lng: 2 } },
};

const good = {
  checkedAt: now.toISOString(),
  days: [
    {
      isoDate: day.isoDate,
      scope: weatherScope(day),
      status: "forecast",
      fetchedAt: now.toISOString(),
      values: { weather: "Synthetic forecast", weatherHighC: 22, weatherLowC: 12 },
    },
  ],
};

const unavailable = {
  checkedAt: now.toISOString(),
  days: [{ isoDate: day.isoDate, scope: weatherScope(day), status: "unavailable" }],
};

let current: ReturnType<typeof useLiveWeather>;

let container: HTMLElement;

function Consumer() {
  const value = useLiveWeather();
  useEffect(() => {
    current = value;
  }, [value]);

  return (
    <output>
      {value.days[0].weatherStatus}: {value.days[0].weatherHighC}
    </output>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ now });
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function mount(testDay = day) {
  await act(async () => {
    container = render(
      <TripProgressProvider>
        <LiveWeatherPage staticDays={[testDay]}>
          <Consumer />
        </LiveWeatherPage>
      </TripProgressProvider>,
    ).container;
    await Promise.resolve();
  });
}

it("retains last-good values and exposes a stale state to actual provider consumers", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(good))
    .mockResolvedValueOnce(Response.json(unavailable));

  vi.stubGlobal("fetch", fetcher);
  await mount();
  expect(container.textContent).toBe("forecast: 22");
  expect(current.refreshedAt).toBe(now.toISOString());
  await act(async () => {
    await current.refresh();
  });
  expect(container.textContent).toBe("stale: 22");
  expect(current.error).not.toBeNull();
  expect(current.refreshedAt).toBe(now.toISOString());
  expect(current.isRefreshing).toBe(false);
});

it("releases in-flight deduplication after a timeout so the next refresh can recover", async () => {
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("Synthetic timeout")), {
            once: true,
          });
        }),
    )
    .mockResolvedValueOnce(Response.json(good));

  vi.stubGlobal("fetch", fetcher);
  await mount();
  expect(current.isRefreshing).toBe(true);
  // A concurrent refresh shares the pending request.
  let duplicate: Promise<void>;
  await act(async () => {
    duplicate = current.refresh();
    await Promise.resolve();
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(WEATHER_REQUEST_TIMEOUT_MS);
    await duplicate;
  });
  expect(current.isRefreshing).toBe(false);
  expect(current.isLoading).toBe(false);
  expect(current.error).not.toBeNull();
  await act(async () => {
    await current.refresh();
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(container.textContent).toBe("forecast: 22");
  expect(current.error).toBeNull();
});

it("loads a newly eligible forecast at Vienna midnight between weather polls", async () => {
  // October 2 enters the 16-day forecast window on September 17 in Vienna.
  const before = "2026-09-16T21:58:00Z";
  const midnight = "2026-09-16T22:00:00Z";
  vi.setSystemTime(new Date(before));

  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({
        checkedAt: before,
        days: [{ isoDate: day.isoDate, scope: weatherScope(day), status: "outside-window" }],
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        checkedAt: midnight,
        days: [{ ...good.days[0], fetchedAt: midnight }],
      }),
    );

  vi.stubGlobal("fetch", fetcher);
  await mount();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(current.days[0].weatherStatus).toBe("outside-window");
  expect(fetcher).toHaveBeenCalledTimes(1);

  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(container.textContent).toBe("forecast: 22");
});

it("does not let a refresh from yesterday hide the new Vienna forecast", async () => {
  const before = "2026-09-16T21:59:00Z";
  const midnight = "2026-09-16T22:00:00Z";
  vi.setSystemTime(new Date(before));

  const old = {
    checkedAt: before,
    days: [{ isoDate: day.isoDate, scope: weatherScope(day), status: "outside-window" }],
  };

  const late = Promise.withResolvers<Response>();

  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(old))
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce(
      Response.json({
        checkedAt: midnight,
        days: [{ ...good.days[0], fetchedAt: midnight }],
      }),
    );

  vi.stubGlobal("fetch", fetcher);
  await mount();
  let oldRefresh: Promise<void>;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(59_000);
    oldRefresh = current.refresh();
  });
  expect(current.isRefreshing).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1_000);
  });
  expect(container.textContent).toBe("forecast: 22");
  await act(async () => {
    late.resolve(Response.json(old));
    await oldRefresh;
  });
  expect(container.textContent).toBe("forecast: 22");
  expect(current.refreshedAt).toBe(midnight);
  expect(current.isRefreshing).toBe(false);
});

it("replaces a response crossing Vienna midnight before the next trip clock tick", async () => {
  // The 25-hour fall-back day ends at 23:00 UTC. November 10 then enters the 16-day window.
  const before = "2026-10-25T22:59:59Z";
  const after = "2026-10-25T23:00:01Z";
  const target = { ...day, isoDate: "2026-11-10" };
  vi.setSystemTime(new Date(before));
  const late = Promise.withResolvers<Response>();

  const fetcher = vi
    .fn<typeof fetch>()
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce(
      Response.json({
        checkedAt: after,
        days: [{ ...good.days[0], isoDate: target.isoDate, fetchedAt: after }],
      }),
    );

  vi.stubGlobal("fetch", fetcher);
  await mount(target);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_000);
    late.resolve(
      Response.json({
        checkedAt: before,
        days: [{ isoDate: target.isoDate, scope: weatherScope(target), status: "outside-window" }],
      }),
    );
  });
  expect(container.textContent).toBe("forecast: 22");
  expect(current.error).toBeNull();
  expect(current.isRefreshing).toBe(false);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(58_000);
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

const forecast = (time: string) =>
  Response.json({
    checkedAt: time,
    days: [{ ...good.days[0], fetchedAt: time }],
  });

async function changeVisibility(state: DocumentVisibilityState) {
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);

  try {
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
  } finally {
    visibility.mockRestore();
  }
}

it("retries a failed midnight refresh on foreground even with a recent last success", async () => {
  const before = "2026-10-01T21:59:00Z";
  const midnight = "2026-10-01T22:00:00Z";
  vi.setSystemTime(new Date(before));

  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(forecast(before))
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce(forecast(midnight));

  vi.stubGlobal("fetch", fetcher);
  await mount();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(container.textContent).toBe("stale: 22");
  expect(current.error).not.toBeNull();
  await changeVisibility("hidden");
  expect(fetcher).toHaveBeenCalledTimes(2);
  await changeVisibility("visible");
  expect(current.refreshedAt).toBe(midnight);
  expect(current.error).toBeNull();
  await changeVisibility("visible");
  expect(fetcher).toHaveBeenCalledTimes(3);
});

it("retires the final forecast at Vienna midnight without polling the archive", async () => {
  const before = "2026-10-02T21:59:00Z";
  vi.setSystemTime(new Date(before));
  const fetcher = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(forecast(before)));
  vi.stubGlobal("fetch", fetcher);
  await mount();
  expect(container.textContent).toBe("forecast: 22");

  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(current.days[0].weatherStatus).toBe("outside-window");
  expect(current.days[0].weather).toBe(day.weather);
  expect(current.error).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30 * 60_000);
  });
  await changeVisibility("visible");
  expect(fetcher).toHaveBeenCalledTimes(1);
});
