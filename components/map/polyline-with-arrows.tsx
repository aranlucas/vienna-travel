"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { visibleRouteArrows } from "@/lib/route-arrows";

/** Matches the SVG renderer's default padding, so arrows cover everything it draws. */
const VIEWPORT_PADDING = 0.1;

interface PolylineWithArrowsProps {
  positions: [number, number][];
  color: string;
  weight?: number;
  opacity?: number;
  dashArray?: string;
  /** Arrow wing length in pixels. */
  arrowSize?: number;
  /** Approximate distance between arrows in pixels. */
  arrowFrequency?: number;
}

export function PolylineWithArrows({
  positions,
  color,
  weight = 3,
  opacity = 0.8,
  dashArray,
  arrowSize = 8,
  arrowFrequency = 100,
}: PolylineWithArrowsProps) {
  const map = useMap();

  useEffect(() => {
    const style = { color, weight, opacity, dashArray };
    const line = L.polyline(positions, style).addTo(map);

    const arrows = L.polygon([], {
      ...style,
      fillOpacity: 1,
      fillRule: "nonzero",
      interactive: false,
    }).addTo(map);

    let projectedZoom: number | null = null;
    let projected: L.Point[] = [];

    const updateArrows = () => {
      const zoom = map.getZoom();

      if (zoom !== projectedZoom) {
        projectedZoom = zoom;
        projected = L.LineUtil.simplify(
          positions.map((position) => map.project(position, zoom)),
          1,
        );
      }

      const { min, max } = map.getPixelBounds();

      if (!min || !max) {
        return;
      }

      const padding = map.getSize().multiplyBy(VIEWPORT_PADDING).add([arrowSize, arrowSize]);

      const visible = visibleRouteArrows(projected, {
        size: arrowSize,
        frequency: arrowFrequency,
        bounds: { min: min.subtract(padding), max: max.add(padding) },
      });

      arrows.setLatLngs(
        visible.map((arrow) => [arrow.map(({ x, y }) => map.unproject([x, y], zoom))]),
      );
    };

    // Leaflet also fires moveend after every zoom and resize.
    map.on("moveend", updateArrows);
    map.whenReady(updateArrows);

    return () => {
      map.off("moveend", updateArrows);
      arrows.remove();
      line.remove();
    };
  }, [positions, color, weight, opacity, dashArray, arrowSize, arrowFrequency, map]);

  return null;
}
