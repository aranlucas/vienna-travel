"use client";

import type { ReactNode } from "react";
import { useTripProgress } from "./trip-progress-context";

/** Keep dated content recoverable through the shared full-trip control. */
export function ThroughDate({ date, children }: ThroughDateProps) {
  const { today, showPast } = useTripProgress();

  return !today || showPast || date >= today ? children : null;
}

type ThroughDateProps = { date: string; children: ReactNode };
