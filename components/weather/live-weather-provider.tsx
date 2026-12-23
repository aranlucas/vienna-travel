"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTripProgress } from "@/components/planning/trip-progress-context";
import { tripClock } from "@/lib/trip-clock";
import type { DayPlan } from "@/lib/tripData";
import { WEATHER_REFRESH_MS } from "@/lib/weather-refresh";
import { fetchWeatherSnapshot } from "@/lib/weather-client";
import { applyWeatherState, mergeWeatherSnapshot, type WeatherState } from "@/lib/weather-snapshot";

const FOCUS_REFRESH_AGE_MS = WEATHER_REFRESH_MS;

import { LiveWeatherContext } from "./live-weather-context";

export function LiveWeatherPage({ children, staticDays }: LiveWeatherPageProps) {
  const { today } = useTripProgress();
  const lastRequestDay = useRef("");
  const [weatherState, setWeatherState] = useState<WeatherState | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const requestController = useRef<AbortController | null>(null);
  const stateRef = useRef<WeatherState | null>(null);
  const staticDaysRef = useRef(staticDays);
  useEffect(() => {
    staticDaysRef.current = staticDays;
  }, [staticDays]);

  const refresh = useCallback(() => {
    const date = tripClock().date;

    if (inFlightRef.current) {
      if (lastRequestDay.current === date) {
        return inFlightRef.current;
      }

      // A request made yesterday cannot include today's newly eligible forecasts.
      requestController.current?.abort();
    }

    lastRequestDay.current = date;
    const controller = new AbortController();
    requestController.current = controller;
    setIsRefreshing(true);

    async function updateWeather(): Promise<void> {
      // Past days only use seasonal guidance, even on a manual refresh.
      const hasUpcomingWeather = staticDaysRef.current.some(
        (day) => day.weatherLocation && day.isoDate >= lastRequestDay.current,
      );

      const payload = hasUpcomingWeather
        ? await fetchWeatherSnapshot(controller.signal).catch(() => null)
        : null;

      if (controller.signal.aborted) {
        return;
      }

      // The request can settle after Vienna midnight but before the next trip clock tick.
      const responseDay = tripClock().date;

      if (responseDay !== lastRequestDay.current) {
        lastRequestDay.current = responseDay;

        return updateWeather();
      }

      const next = mergeWeatherSnapshot(staticDaysRef.current, stateRef.current, payload);
      stateRef.current = next;
      setWeatherState(next);
    }

    const request = updateWeather().finally(() => {
      if (!controller.signal.aborted) {
        inFlightRef.current = null;
        setIsRefreshing(false);
      }
    });

    inFlightRef.current = request;

    return request;
  }, []);

  useEffect(() => {
    const refreshWeather = () => {
      refresh().catch(reportError);
    };

    refreshWeather();
    const interval = window.setInterval(refreshWeather, WEATHER_REFRESH_MS);

    const refreshIfStale = () => {
      if (document.visibilityState !== "visible") {
        return;
      }

      const lastSuccess = stateRef.current?.refreshedAt;

      if (
        stateRef.current?.error ||
        Date.now() - (lastSuccess ? Date.parse(lastSuccess) : 0) >= FOCUS_REFRESH_AGE_MS
      ) {
        refreshWeather();
      }
    };

    document.addEventListener("visibilitychange", refreshIfStale);
    window.addEventListener("online", refreshWeather);

    return () => {
      requestController.current?.abort();
      inFlightRef.current = null;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfStale);
      window.removeEventListener("online", refreshWeather);
    };
  }, [refresh]);

  useEffect(() => {
    if (today && today !== lastRequestDay.current) {
      refresh().catch(reportError);
    }
  }, [today, refresh]);

  const days = useMemo(
    () => applyWeatherState(staticDays, weatherState),
    [staticDays, weatherState],
  );

  const isLoading = weatherState === null;
  const error = weatherState?.error ?? null;
  const refreshedAt = weatherState?.refreshedAt ?? null;

  const value = useMemo(
    () => ({ days, error, isLoading, isRefreshing, refreshedAt, refresh }),
    [days, error, isLoading, isRefreshing, refreshedAt, refresh],
  );

  return (
    <LiveWeatherContext.Provider value={value}>
      <main className="min-h-screen">{children}</main>
    </LiveWeatherContext.Provider>
  );
}

type LiveWeatherPageProps = {
  children: ReactNode;
  staticDays: DayPlan[];
};
