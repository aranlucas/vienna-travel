"use client";

import dynamic from "next/dynamic";
import type { ElevationPoint } from "@/lib/tripData";

import type { TooltipProps } from "recharts";
import { formatFeet, formatMiles, toFeet } from "@/lib/units";

function CustomTooltip({ active, payload }: ElevationTooltipProps) {
  if (!active || !payload?.length) {
    return null;
  }

  const dist = payload[0]?.payload?.distance;
  const elev = payload[0]?.value;

  if (dist === undefined || elev === undefined) {
    return null;
  }

  return (
    <div className="rounded border border-amber/30 bg-dark-card px-3 py-2 text-xs shadow-lg">
      <div className="text-cream-muted">{formatMiles(dist)}</div>
      <div className="font-medium text-amber">{formatFeet(elev)}</div>
    </div>
  );
}

// Load the chart library only when a hike with elevation data is displayed.
const ElevationChart = dynamic(
  async () => {
    const { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } = await import("recharts");

    return function ElevationProfile({ data, height }: HikeElevationProps) {
      const elevations = data.map((d) => d.elevation);
      const minEle = Math.min(...elevations);
      const maxEle = Math.max(...elevations);
      const padding = (maxEle - minEle) * 0.12;

      return (
        <AreaChart
          responsive
          width="100%"
          height={height}
          data={data}
          margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="elevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#d4a853" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#d4a853" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="2 4" stroke="#2a3a2a" vertical={false} />
          <XAxis
            dataKey="distance"
            tick={{ fill: "#c8c0b0", fontSize: 10 }}
            tickFormatter={(v: number) => formatMiles(v)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#c8c0b0", fontSize: 10 }}
            tickFormatter={(v: number) => `${Math.round(toFeet(v)).toLocaleString()}ft`}
            axisLine={false}
            tickLine={false}
            width={52}
            domain={[minEle - padding, maxEle + padding]}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="elevation"
            stroke="#d4a853"
            strokeWidth={2}
            fill="url(#elevGrad)"
          />
        </AreaChart>
      );
    };
  },
  {
    ssr: false,
    loading: () => (
      <div className="w-full animate-pulse rounded bg-forest-green/15" style={{ height: 110 }} />
    ),
  },
);

interface HikeElevationProps {
  data: ElevationPoint[];
  height?: number;
}

export function HikeElevation({ data, height = 110 }: HikeElevationProps) {
  if (!data.length) {
    return null;
  }

  return <ElevationChart data={data} height={height} />;
}

type TooltipDistance = { distance?: number };

type TooltipEntry = { value?: number; payload?: TooltipDistance };

type ElevationTooltipProps = TooltipProps<number, string> & {
  payload?: TooltipEntry[];
};
