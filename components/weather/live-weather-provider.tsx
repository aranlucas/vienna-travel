"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DayPlan } from "@/lib/tripData";
import { WEATHER_REFRESH_MS } from "@/lib/weather-refresh";
import { fetchWeatherSnapshot } from "@/lib/weather-client";
import { applyWeatherState, mergeWeatherSnapshot, type WeatherState } from "@/lib/weather-snapshot";

const FOCUS_REFRESH_AGE_MS = WEATHER_REFRESH_MS;

import { LiveWeatherContext } from "./live-weather-context";

export function LiveWeatherPage({ children, staticDays }: LiveWeatherPageProps) {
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
    if (inFlightRef.current) {
      return inFlightRef.current;
    }

    const controller = new AbortController();
    requestController.current = controller;
    setIsRefreshing(true);

    async function updateWeather() {
      const payload = await fetchWeatherSnapshot(controller.signal).catch(() => null);

      if (controller.signal.aborted) {
        return;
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

      if (Date.now() - (lastSuccess ? Date.parse(lastSuccess) : 0) >= FOCUS_REFRESH_AGE_MS) {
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
