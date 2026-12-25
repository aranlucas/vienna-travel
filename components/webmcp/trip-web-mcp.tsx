"use client";

import { installWebMCP } from "@mcp-b/webmcp-polyfill";
import { useWebMCP } from "usewebmcp";
import { z } from "zod";
import type { BookingItem, DayPlan, LiveCheckItem } from "@/lib/tripData";
import { useLiveWeatherDays } from "@/components/weather/live-weather-context";

installWebMCP();

const NO_INPUT_SCHEMA = {
  type: "object",
  properties: {},
  additionalProperties: false,
} as const;

const DAY_INPUT_SCHEMA = {
  type: "object",
  properties: {
    date_or_day: {
      type: "string",
      description:
        "A trip date, date label, day title, or day number, such as 2026-09-10, Sept 10, or Day 6.",
    },
  },
  required: ["date_or_day"],
  additionalProperties: false,
} as const;

const WEATHER_INPUT_SCHEMA = {
  type: "object",
  properties: {
    date_or_day: {
      type: "string",
      description:
        "Optional trip date, date label, day title, or day number. Omit it for the full outlook.",
    },
  },
  additionalProperties: false,
} as const;

const SEARCH_INPUT_SCHEMA = {
  type: "object",
  properties: {
    query: {
      type: "string",
      description:
        "Plain-language search text, such as Hallstatt, rental car, rain, hike, dinner, or airport.",
      minLength: 2,
    },
  },
  required: ["query"],
  additionalProperties: false,
} as const;

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  idempotentHint: true,
  openWorldHint: false,
  untrustedContentHint: false,
} as const;

type PhaseSummary = {
  id: string;
  title: string;
  dates: string;
  subtitle: string;
};

type TripSummary = {
  title: string;
  subtitle: string;
  dates: string;
  totalDays: number;
  travelers: number;
};

type ToolFailure = {
  content: { type: "text"; text: string }[];
  isError: true;
};

type TripWebMcpProps = {
  trip: TripSummary;
  phases: PhaseSummary[];
  days: DayPlan[];
  bookings: BookingItem[];
  liveChecks: LiveCheckItem[];
};

function normalize(value: string): string {
  return value
    .toLocaleLowerCase()
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim();
}

function findDay(days: DayPlan[], input: string): DayPlan | undefined {
  // "9/10" is September 10; the dates here are written 09-10.
  const query = normalize(input).replace(
    /^(\d{1,2}) (\d{1,2})$/,
    (_, month: string, date: string) => `${month.padStart(2, "0")} ${date.padStart(2, "0")}`,
  );

  if (!query) {
    return undefined;
  }

  // A number must match in full: "Sept 1" is not part of "Sept 10".
  const phrase = new RegExp(String.raw`(?<!\d)${query}(?!\d)`);

  return days.find((day) => {
    const dayNumber = day.dayLabel.match(/Day\s+(\d+)/i)?.[1];

    return [day.isoDate, day.date, day.dayLabel, day.title, dayNumber ? `day ${dayNumber}` : ""]
      .map(normalize)
      .some((candidate) => phrase.test(candidate));
  });
}

function requireDay(days: DayPlan[], input: string): DayPlan {
  const day = findDay(days, readText("date_or_day", input));

  if (!day) {
    throw new Error(
      `No trip day matched "${input}". Available dates are ${days.map((item) => item.isoDate).join(", ")}.`,
    );
  }

  return day;
}

/** Agents can send input that breaks the schema: the browser does not check it. */
function readText(name: string, value: string): string {
  const parsed = z.string().safeParse(value);

  if (!parsed.success) {
    throw new Error(`${name} must be text.`);
  }

  return parsed.data;
}

/**
 * Returns a failure as an `isError` result. The browser replaces the message of
 * a thrown error with "Tool execution failed", so the agent would not see it.
 */
function answer<T>(read: () => T): Promise<T | ToolFailure> {
  try {
    return Promise.resolve(read());
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);

    return Promise.resolve({ content: [{ type: "text", text }], isError: true });
  }
}

function weatherForDay(day: DayPlan) {
  return {
    isoDate: day.isoDate,
    date: day.date,
    day: day.title,
    location: day.weatherLocation?.name,
    locationElevationM: day.weatherLocation?.elevationM,
    source: day.weatherSource,
    status: day.weatherStatus,
    fetchedAt: day.weatherFetchedAt,
    forecastLeadDays: day.weatherForecastLeadDays,
    plannedWindow: day.weatherWindow,
    plannedExposure: day.weatherExposure,
    summary: day.weather,
    guidance: day.weatherNote,
    highC: day.weatherHighC,
    lowC: day.weatherLowC,
    feelsHighC: day.weatherFeelsHighC,
    feelsLowC: day.weatherFeelsLowC,
    precipitationProbabilityPct: day.weatherPrecipPct,
    precipitationMm: day.weatherPrecipMm,
    precipitationHours: day.weatherPrecipHours,
    windKph: day.weatherWindKph,
    gustKph: day.weatherGustKph,
    windDirectionDegrees: day.weatherWindDirectionDeg,
    uvMax: day.weatherUvMax,
    sunriseLocal: day.weatherSunrise,
    sunsetLocal: day.weatherSunset,
    liveForecastOpens: day.weatherUnlocks,
  };
}

export function TripWebMcp({
  trip,
  phases,
  days: staticDays,
  bookings,
  liveChecks,
}: TripWebMcpProps) {
  const days = useLiveWeatherDays(staticDays);

  useWebMCP({
    name: "get_trip_overview",
    description:
      "Returns the Austria trip dates, phase sequence, booking status, and dated pre-departure checks. Use for a concise orientation to the existing plan.",
    inputSchema: NO_INPUT_SCHEMA,
    annotations: READ_ONLY_ANNOTATIONS,
    execute: () =>
      Promise.resolve({
        trip,
        phases,
        booked: bookings.filter((booking) => booking.booked),
        stillToBook: bookings.filter((booking) => !booking.booked),
        liveChecks,
      }),
  });

  useWebMCP({
    name: "get_day_plan",
    description:
      "Returns the complete existing itinerary for one trip day, including timed activities, lodging, notes, carry list, and weather. Use when the user asks what happens on a specific day.",
    inputSchema: DAY_INPUT_SCHEMA,
    annotations: READ_ONLY_ANNOTATIONS,
    execute: ({ date_or_day }) => answer(() => requireDay(days, date_or_day)),
  });

  useWebMCP({
    name: "get_weather_outlook",
    description:
      "Returns the detailed weather outlook already loaded by the site, including full-day conditions and, on exposed mountain days, an hourly forecast aggregated across the planned activity window. Also includes source, forecast lead time, elevation, precipitation, wind, gusts, UV, and daylight. Use for trip-weather and packing questions.",
    inputSchema: WEATHER_INPUT_SCHEMA,
    annotations: READ_ONLY_ANNOTATIONS,
    execute: ({ date_or_day }) =>
      answer(() => {
        // Agents often send null for an optional field.
        if (!date_or_day) {
          return days.map(weatherForDay);
        }

        return weatherForDay(requireDay(days, date_or_day));
      }),
  });

  useWebMCP({
    name: "search_trip_plan",
    description:
      "Searches the existing itinerary, bookings, and live checks for a place, activity, transport detail, lodging, meal, hike, or planning topic. Use when the relevant day is unknown.",
    inputSchema: SEARCH_INPUT_SCHEMA,
    annotations: READ_ONLY_ANNOTATIONS,
    execute: ({ query }) =>
      answer(() => {
        const normalizedQuery = normalize(readText("query", query));

        if (normalizedQuery.length < 2) {
          throw new Error("Search query must contain at least two characters.");
        }

        const records = [
          ...days.map((day) => ({
            kind: "day-plan",
            id: day.isoDate,
            title: `${day.date} · ${day.title}`,
            data: day,
          })),
          ...bookings.map((booking, index) => ({
            kind: "booking",
            id: `booking-${index + 1}`,
            title: booking.item,
            data: booking,
          })),
          ...liveChecks.map((check) => ({
            kind: "live-check",
            id: check.id,
            title: check.title,
            data: check,
          })),
        ];

        const matches = records
          .filter((record) => normalize(JSON.stringify(record)).includes(normalizedQuery))
          .slice(0, 20);

        return { query, totalMatches: matches.length, matches };
      }),
  });

  return null;
}
